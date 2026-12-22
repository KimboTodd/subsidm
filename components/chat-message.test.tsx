import type { UIMessage } from 'ai';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { cardFixtures } from '../lib/cards/fixtures';
import { itemCard } from '../lib/cards/kinds/item';
import { cardToText, type Card } from '../lib/cards/registry';
import { SRD_ATTRIBUTION } from '../lib/rules/attribution';

import { ChatMessage } from './chat-message';
import { ChatMessageActions } from './chat-message-actions';

vi.mock('@/lib/utils', () => import('../lib/utils'));
vi.mock(
  '@/lib/hooks/use-copy-to-clipboard',
  () => import('../lib/hooks/use-copy-to-clipboard'),
);
vi.mock('@/components/ui/button', () => import('./ui/button'));
vi.mock('@/components/ui/icons', () => import('./ui/icons'));
vi.mock('./ui/codeblock', () => ({ CodeBlock: () => null }));
vi.mock('./chat-message-actions', () => ({
  ChatMessageActions: vi.fn(() => null),
}));

const offer = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
} satisfies Card;
const tool = { type: 'tool-create_item', toolCallId: 'item-call' } as const;

const ruleOffer = {
  kind: 'rule',
  version: 1,
  data: cardFixtures.rule,
} satisfies Card;
const lookup = {
  type: 'tool-lookup_rule',
  toolCallId: crypto.randomUUID(),
} as const;

it('uses the signed-in profile image for user messages and falls back without one', () => {
  const message: UIMessage = { id: 'question', role: 'user', parts: [] };
  const userImage = 'https://lh3.googleusercontent.com/example';
  const withImage = renderToStaticMarkup(
    <ChatMessage message={message} userImage={userImage} />,
  );
  expect(withImage).toContain(encodeURIComponent(userImage));
  expect(withImage).not.toContain('aria-label="User"');
  expect(renderToStaticMarkup(<ChatMessage message={message} />)).toContain(
    'aria-label="User"',
  );
});

it('uses the homunculus artwork for assistant messages even when signed in', () => {
  const message: UIMessage = { id: 'reply', role: 'assistant', parts: [] };
  const userImage = 'https://lh3.googleusercontent.com/example';
  const html = renderToStaticMarkup(
    <ChatMessage message={message} userImage={userImage} />,
  );
  expect(html).toContain('%2Fhomunculus.png');
  expect(html).not.toContain(encodeURIComponent(userImage));
});

it('right-aligns and insets the player turn without moving assistant turns', () => {
  const parts = [{ type: 'text', text: 'The gate is locked.' }] as const;
  const user = renderToStaticMarkup(
    <ChatMessage message={{ id: 'user', role: 'user', parts: [...parts] }} />,
  );
  const assistant = renderToStaticMarkup(
    <ChatMessage
      message={{ id: 'assistant', role: 'assistant', parts: [...parts] }}
    />,
  );
  expect(user).toContain('flex-row-reverse pl-6');
  expect(user).toContain('text-right');
  expect(assistant).toContain('md:-ml-12');
  expect(assistant).not.toMatch(/flex-row-reverse|text-right/);
});

it('renders Markdown and cards in order and passes the offer source to cardActions', () => {
  vi.mocked(ChatMessageActions).mockClear();

  const message: UIMessage = {
    id: 'reply',
    role: 'assistant',
    parts: [
      { type: 'text', text: '**Before ' },
      { type: 'text', text: 'the card**' },
      { ...tool, state: 'output-available', input: offer.data, output: offer },
      { type: 'text', text: 'After the card' },
    ],
  };
  const cardActions = vi.fn(() => <button>Keep this</button>);
  const html = renderToStaticMarkup(
    <ChatMessage message={message} cardActions={cardActions} />,
  );

  expect(html).toMatch(
    /<strong>Before the card<\/strong>[\s\S]*Emberglass Dagger[\s\S]*Keep this[\s\S]*After the card/,
  );
  expect(cardActions).toHaveBeenCalledExactlyOnceWith(offer, {
    messageId: 'reply',
    toolCallId: 'item-call',
  });
  expect(vi.mocked(ChatMessageActions).mock.calls[0]?.[0]).toEqual({
    content: `**Before the card**\n\n${cardToText(offer)}\n\nAfter the card`,
  });
});

it.each(['input-streaming', 'input-available'] as const)(
  'renders a skeleton for %s',
  state => {
    vi.mocked(ChatMessageActions).mockClear();

    const message: UIMessage = {
      id: 'reply',
      role: 'assistant',
      parts: [{ ...tool, state, input: {} }],
    };

    expect(renderToStaticMarkup(<ChatMessage message={message} />)).toContain(
      'still inking this card',
    );
    expect(vi.mocked(ChatMessageActions).mock.calls[0]?.[0]).toEqual({
      content: '',
    });
  },
);

it('renders an in-character tool error and its detail', () => {
  const message: UIMessage = {
    id: 'reply',
    role: 'assistant',
    parts: [
      {
        ...tool,
        state: 'output-error',
        input: {},
        errorText: 'Missing category',
      },
    ],
  };

  const html = renderToStaticMarkup(<ChatMessage message={message} />);

  expect(html).toContain('Oh, bother.');
  expect(html).toContain('Missing category');
});

it('renders a rule lookup with attribution in the card and copied message', () => {
  vi.mocked(ChatMessageActions).mockClear();
  const message: UIMessage = {
    id: crypto.randomUUID(),
    role: 'assistant',
    parts: [
      {
        ...lookup,
        state: 'output-available',
        input: { query: 'grappled' },
        output: ruleOffer,
      },
    ],
  };

  expect(renderToStaticMarkup(<ChatMessage message={message} />)).toContain(
    'SRD 5.2.1 · CC-BY-4.0',
  );
  expect(vi.mocked(ChatMessageActions).mock.calls[0]?.[0].content).toContain(
    SRD_ATTRIBUTION,
  );
});

it('renders a skeleton while the rule lookup is pending', () => {
  const message: UIMessage = {
    id: crypto.randomUUID(),
    role: 'assistant',
    parts: [
      { ...lookup, state: 'input-available', input: { query: 'grappled' } },
    ],
  };

  expect(renderToStaticMarkup(<ChatMessage message={message} />)).toContain(
    'still inking this card',
  );
});

it('renders neither a card nor a fallback for an empty lookup', () => {
  const message: UIMessage = {
    id: crypto.randomUUID(),
    role: 'assistant',
    parts: [
      {
        ...lookup,
        state: 'output-available',
        input: { query: 'unknown' },
        output: { found: false, query: 'unknown' },
      },
      { type: 'text', text: "No rule in the SRD, master. It's the DM's call." },
    ],
  };
  const cardActions = vi.fn(() => <button>Save</button>);
  const html = renderToStaticMarkup(
    <ChatMessage message={message} cardActions={cardActions} />,
  );

  expect(html).toContain('No rule in the SRD, master.');
  expect(html).not.toMatch(
    /<article|<details|My ink smudged|Oh, bother|still inking this card/,
  );
  expect(cardActions).not.toHaveBeenCalled();
});
