import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { cardFixtures } from '../../lib/cards/fixtures';
import { CardLibraryContext } from '../../lib/cards/use-card-library';
import type { CardId, CardSource, SavedCard } from '../../lib/cards/library';
import { itemCard } from '../../lib/cards/kinds/item';

import { SaveCardButton } from './save-card-button';

vi.mock('@/app/actions/cardActions', () => ({
  listCards: vi.fn(),
  removeCard: vi.fn(),
  saveCard: vi.fn(),
}));
vi.mock('@/components/ui/button', () => import('../ui/button'));
vi.mock(
  '@/lib/cards/use-card-library',
  () => import('../../lib/cards/use-card-library'),
);
vi.mock('@/lib/utils', () => import('../../lib/utils'));

const card = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
};
const source: CardSource = {
  chatId: 'chat',
  messageId: 'message',
  toolCallId: 'item-call',
};
const savedCard: SavedCard = {
  ...card,
  id: 'saved-item' as CardId,
  userId: 'user',
  title: 'Emberglass Dagger',
  source,
  createdAt: 1,
  updatedAt: 1,
};

function renderButton(cards: SavedCard[] = []) {
  const library = {
    cards,
    status: 'ready' as const,
    retry: vi.fn(),
    save: vi.fn(async () => savedCard),
    remove: vi.fn(async () => {}),
  };

  return renderToStaticMarkup(
    <CardLibraryContext.Provider value={library}>
      <SaveCardButton card={card} source={source} />
    </CardLibraryContext.Provider>,
  );
}

describe('SaveCardButton', () => {
  it('renders Save when the card is not saved', () => {
    expect(renderButton()).toContain('>Save</button>');
  });

  it('renders Saved and disables the button for a saved source', () => {
    const html = renderButton([savedCard]);

    expect(html).toContain('>Saved</button>');
    expect(html).toMatch(/<button[^>]*disabled/);
  });
});
