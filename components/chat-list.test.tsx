import type { UIMessage } from 'ai';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { CardLibraryContext } from '../lib/cards/use-card-library';
import type { CardId, SavedCard } from '../lib/cards/library';
import { cardFixtures } from '../lib/cards/fixtures';
import { itemCard } from '../lib/cards/kinds/item';

vi.mock('@/app/actions/cardActions', () => ({
  listCards: vi.fn(),
  removeCard: vi.fn(),
  saveCard: vi.fn(),
}));
vi.mock(
  '@/components/cards/save-card-button',
  () => import('./cards/save-card-button'),
);
vi.mock('@/components/chat-message', () => import('./chat-message'));
vi.mock('@/components/ui/button', () => import('./ui/button'));
vi.mock('@/components/ui/separator', () => ({
  Separator: () => null,
}));
vi.mock(
  '@/lib/cards/use-card-library',
  () => import('../lib/cards/use-card-library'),
);
vi.mock(
  '@/lib/hooks/use-copy-to-clipboard',
  () => import('../lib/hooks/use-copy-to-clipboard'),
);
vi.mock('@/lib/utils', () => import('../lib/utils'));

vi.mock('./chat-message-actions', () => ({
  ChatMessageActions: () => null,
}));
vi.mock('./cards/card-view', () => ({
  CardView: ({ actions }: { actions: ReactNode }) => <div>{actions}</div>,
}));
vi.mock('./ui/icons', () => ({
  IconOpenAI: () => null,
  IconUser: () => null,
}));
vi.mock('./ui/codeblock', () => ({
  CodeBlock: () => null,
}));

import { ChatList } from './chat-list';

const offer = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
};
const message: UIMessage = {
  id: 'reply',
  role: 'assistant',
  parts: [
    {
      type: 'tool-create_item',
      toolCallId: 'item-call',
      state: 'output-available',
      input: offer.data,
      output: offer,
    },
  ],
};
const savedCard: SavedCard = {
  ...offer,
  id: 'saved-item' as CardId,
  userId: 'user',
  title: 'Emberglass Dagger',
  source: {
    chatId: 'chat',
    messageId: 'reply',
    toolCallId: 'item-call',
  },
  createdAt: 1,
  updatedAt: 1,
};

function renderChatList(chatId?: string) {
  const library = {
    cards: [],
    status: 'ready' as const,
    retry: vi.fn(),
    save: async () => savedCard,
    remove: async () => {},
  };

  return renderToStaticMarkup(
    <CardLibraryContext.Provider value={library}>
      <ChatList messages={[message]} chatId={chatId} />
    </CardLibraryContext.Provider>,
  );
}

it('renders a Save button when chatId is set', () => {
  expect(renderChatList('chat-id')).toContain('>Save</button>');
});

it('renders no Save button when chatId is unset', () => {
  expect(renderChatList()).not.toContain('>Save</button>');
});
