import type { UIMessage } from 'ai';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { cardFixtures } from '../lib/cards/fixtures';
import { itemCard } from '../lib/cards/kinds/item';
import { cardToText, type Card } from '../lib/cards/registry';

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
