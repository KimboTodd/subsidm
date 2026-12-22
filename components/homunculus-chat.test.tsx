// @vitest-environment jsdom

import type { UIMessage } from 'ai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { cardFixtures } from '@/lib/cards/fixtures';
import { createSavedCard } from '@/lib/cards/store-library';
import { BOARD_STORAGE_KEY, emptyBoard } from '@/lib/play/schema';
import { applyDamage, seedVitals } from '@/lib/play/vitals';

import { CardLibraryProvider } from './card-library-provider';
import { HomunculusChat, type ChatLayout } from './homunculus-chat';
import { HomunculusChatProvider } from './homunculus-chat-provider';
import { initCharacterInput } from './initMessages';
import { BoardProvider } from './play/board-provider';
import { PlayShell } from './play/play-shell';
import { PrepPlaySwitch } from './prep-play-switch';
import { TooltipProvider } from './ui/tooltip';

const router = vi.hoisted(() => ({ push: vi.fn() }));
const pathname = vi.hoisted(() => ({ current: '/' }));
const { listChatHistory, loadChat } = vi.hoisted(() => ({
  listChatHistory: vi.fn(),
  loadChat: vi.fn(),
}));
const { listCards, toastError } = vi.hoisted(() => ({
  listCards: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
  useRouter: () => router,
}));

vi.mock('@/app/actions/cardActions', () => ({
  listCards,
  removeCard: vi.fn(),
  saveCard: vi.fn(),
}));

vi.mock('@/app/actions/chatActions', () => ({ listChatHistory, loadChat }));
vi.mock('react-hot-toast', () => ({ toast: { error: toastError } }));

const savedChat = {
  id: 'saved-chat',
  title: 'Dungeon notes',
  messages: [
    {
      id: 'message-1',
      role: 'assistant',
      parts: [{ type: 'text', text: 'The gate is locked.' }],
    },
  ] satisfies UIMessage[],
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

async function renderChat(layout: ChatLayout, saved = false) {
  await act(async () =>
    root.render(
      <TooltipProvider>
        <HomunculusChatProvider>
          <HomunculusChat
            key={layout}
            layout={layout}
            savedChat={saved ? savedChat : undefined}
          />
        </HomunculusChatProvider>
      </TooltipProvider>,
    ),
  );
}

function prompt() {
  const textarea = container.querySelector('textarea');
  if (!textarea) throw new Error('Expected a chat prompt');
  return textarea;
}

async function draft(text: string) {
  await act(async () => {
    const textarea = prompt();
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )?.set?.call(textarea, text);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function click(label: string) {
  const button = [...container.querySelectorAll('button')].find(
    candidate =>
      (candidate.getAttribute('aria-label') ??
        candidate.textContent?.trim()) === label,
  );
  if (!button) throw new Error(`Missing button: ${label}`);
  await act(async () => button.click());
}

it('keeps a saved conversation and unsent draft across Prep and drawer remounts', async () => {
  await renderChat('page', true);
  expect(container.textContent).toContain('The gate is locked.');
  await draft('Who has the key?');

  await renderChat('drawer');
  expect(container.textContent).toContain('The gate is locked.');
  expect(prompt().value).toBe('Who has the key?');

  await renderChat('page', true);
  expect(container.textContent).toContain('The gate is locked.');
  expect(prompt().value).toBe('Who has the key?');
});

it('renders saved messages before the provider can run an effect', () => {
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <HomunculusChatProvider>
        <HomunculusChat layout="page" savedChat={savedChat} />
      </HomunculusChatProvider>
    </TooltipProvider>,
  );
  expect(html).toContain('The gate is locked.');
  expect(html).not.toContain('Hail, noble Dungeon Master!');
});

it('New Chat in the drawer clears the prior conversation and draft and opens Prep', async () => {
  await renderChat('page', true);
  await renderChat('drawer');
  await draft('Who has the key?');
  expect(prompt().value).toBe('Who has the key?');
  await click('New Chat');

  expect(router.push).toHaveBeenLastCalledWith('/');
  expect(container.textContent).not.toContain('The gate is locked.');
  expect(prompt().value).toBe(initCharacterInput);
});

it.each([true, false])(
  'cleans up only the legacy token key without reading it (present: %s)',
  async hasToken => {
    if (hasToken) localStorage.setItem('ai-token', 'legacy-value');
    localStorage.setItem('subsidm:cards', 'saved cards');
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
    vi.stubEnv('VERCEL_ENV', 'preview');

    await renderChat('page');
    expect(document.querySelector('input[type="password"]')).toBeNull();
    await renderChat('drawer');
    expect(document.querySelector('input[type="password"]')).toBeNull();

    expect(removeItem).toHaveBeenCalledExactlyOnceWith('ai-token');
    expect(getItem).not.toHaveBeenCalledWith('ai-token');
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem('subsidm:cards')).toBe('saved cards');
  },
);

it('keeps chat usable if browser storage blocks token cleanup', async () => {
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => {
    throw new DOMException('Storage is blocked', 'SecurityError');
  });

  await renderChat('page');
  await draft('Where is the key?');

  expect(prompt().value).toBe('Where is the key?');
});

it('continues a streamed reply when Prep is replaced by the drawer', async () => {
  localStorage.setItem('ai-token', 'not valid JSON');
  const requestBodies: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, options: RequestInit) => {
      requestBodies.push(JSON.parse(String(options.body)));
      return new Response(
        new ReadableStream<Uint8Array>({
          start(stream) {
            const encoder = new TextEncoder();
            const write = (data: object) =>
              stream.enqueue(
                encoder.encode(`data: ${JSON.stringify(data)}\n\n`),
              );
            finishReply = () => {
              write({
                type: 'text-delta',
                id: 'reply',
                delta: 'The key is upstairs.',
              });
              write({ type: 'text-end', id: 'reply' });
              stream.enqueue(encoder.encode('data: [DONE]\n\n'));
              stream.close();
            };
            write({ type: 'text-start', id: 'reply' });
          },
        }),
        { headers: { 'content-type': 'text/event-stream' } },
      );
    }),
  );
  let finishReply: () => void = () => {
    throw new Error('Expected a started reply');
  };
  await renderChat('page');
  await draft('Where is the key?');
  await click('Send message');
  expect(container.textContent).toContain('Stop generating');

  await renderChat('drawer');
  await draft('My next question');
  await act(async () => finishReply());

  expect(container.textContent).toContain('Where is the key?');
  expect(container.textContent).toContain('The key is upstairs.');
  expect(prompt().value).toBe('My next question');
  expect(requestBodies).toEqual([
    {
      id: expect.any(String),
      messages: [expect.objectContaining({ role: 'user' })],
      trigger: 'submit-message',
    },
  ]);

  await click('Regenerate response');
  await act(async () => finishReply());
  expect(requestBodies[1]).toEqual({
    ...(requestBodies[0] as object),
    trigger: 'regenerate-message',
  });
  expect(requestBodies).toHaveLength(2);
});

it('opens signed-in history in the drawer and hides history when signed out', async () => {
  listChatHistory.mockResolvedValue([
    { id: savedChat.id, title: savedChat.title },
  ]);
  loadChat.mockResolvedValueOnce(null).mockResolvedValueOnce(savedChat);
  async function render(signedIn: boolean) {
    await act(async () =>
      root.render(
        <TooltipProvider>
          <HomunculusChatProvider>
            <BoardProvider>
              <PlayShell signedIn={signedIn} />
            </BoardProvider>
          </HomunculusChatProvider>
        </TooltipProvider>,
      ),
    );
  }
  await render(false);
  await click('Homunculus chat');
  expect(container.textContent).not.toContain('History');

  await render(true);
  expect(listChatHistory).not.toHaveBeenCalled();
  await click('History');
  expect(listChatHistory).toHaveBeenCalledOnce();
  expect(loadChat).not.toHaveBeenCalled();
  await click('Dungeon notes');
  expect(loadChat).toHaveBeenLastCalledWith(savedChat.id);
  expect(container.querySelector('[role="alert"]')?.textContent).toBe(
    'Could not load this chat.',
  );
  await click('Dungeon notes');
  expect(container.textContent).toContain('The gate is locked.');
});

it('leaves the board interactive and restores focus when the drawer closes', async () => {
  const editHp = vi.fn();
  await act(async () =>
    root.render(
      <TooltipProvider>
        <HomunculusChatProvider>
          <button type="button" onClick={editHp}>
            Edit HP
          </button>
          <BoardProvider>
            <PlayShell signedIn={false} />
          </BoardProvider>
        </HomunculusChatProvider>
      </TooltipProvider>,
    ),
  );
  await click('Homunculus chat');
  const drawer = container.querySelector('aside');
  expect(drawer?.hidden).toBe(false);
  await click('Edit HP');
  expect(editHp).toHaveBeenCalledOnce();
  expect(drawer?.hidden).toBe(false);
  await act(async () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
  );
  expect(drawer?.hidden).toBe(true);
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Homunculus chat',
  );
  await click('Homunculus chat');
  await click('Close');
  expect(drawer?.hidden).toBe(true);
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Homunculus chat',
  );
});

it('keeps the stored party intact during a card load error and restores it on Retry', async () => {
  vi.useFakeTimers();
  const saved = createSavedCard(
    { kind: 'character', version: 1, data: cardFixtures.character },
    'user',
  );
  const storedBoard = JSON.stringify(
    {
      ...emptyBoard(),
      party: [
        {
          cardId: saved.id,
          vitals: applyDamage(seedVitals(cardFixtures.character), 2),
        },
      ],
    },
    null,
    2,
  );
  localStorage.setItem(BOARD_STORAGE_KEY, storedBoard);
  listCards.mockRejectedValue(new Error('Unavailable'));
  await act(async () =>
    root.render(
      <TooltipProvider>
        <HomunculusChatProvider>
          <CardLibraryProvider signedIn>
            <BoardProvider>
              <PlayShell signedIn />
            </BoardProvider>
          </CardLibraryProvider>
        </HomunculusChatProvider>
      </TooltipProvider>,
    ),
  );
  expect(
    container.querySelector('output svg[aria-hidden="true"]'),
  ).not.toBeNull();
  expect(container.textContent).toContain('Loading party…');
  expect(container.textContent).not.toContain("Couldn't load your characters.");
  await act(async () => vi.advanceTimersByTimeAsync(2000));

  expect(container.textContent).toContain("Couldn't load your characters.");
  expect(container.textContent).not.toMatch(
    /Party overview|Start combat|Open initiative/,
  );
  expect(container.textContent).toContain('Dice roller');
  const chatButton = container.querySelector(
    'button[aria-label="Homunculus chat"]',
  );
  expect(chatButton?.querySelector('img')?.getAttribute('src')).toContain(
    '%2Fhomunculus.png',
  );
  expect(chatButton?.textContent).toBe('');
  expect(localStorage.getItem(BOARD_STORAGE_KEY)).toBe(storedBoard);

  listCards.mockResolvedValue([saved]);
  await click('Retry');
  expect(container.textContent).not.toContain("Couldn't load your characters.");
  expect(container.textContent).not.toContain('Loading party…');
  expect(container.textContent).toContain(saved.title);
  const hp = [...container.querySelectorAll('label')].find(
    label => label.textContent === 'Current HP',
  )?.control;
  expect(hp).toHaveProperty('value', '5');
});

it.each([
  ['/', 'Prep'],
  ['/chat/saved-chat', 'Prep'],
  ['/play', 'Play'],
])('links to both modes and marks %s as %s', async (path, active) => {
  pathname.current = path;
  await act(async () => root.render(<PrepPlaySwitch />));

  const prep = container.querySelector('a[href="/"]');
  const play = container.querySelector('a[href="/play"]');
  expect(prep?.textContent).toBe('Prep');
  expect(play?.textContent).toBe('Play');
  expect(container.querySelector('[aria-current="page"]')?.textContent).toBe(
    active,
  );
});
