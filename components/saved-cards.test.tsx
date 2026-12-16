import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { cardFixtures } from '@/lib/cards/fixtures';
import type { CardId, SavedCard } from '@/lib/cards/library';
import { itemCard } from '@/lib/cards/kinds/item';
import { CardLibraryContext } from '@/lib/cards/use-card-library';

import { SavedCards } from './saved-cards';

const savedCard: SavedCard = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
  id: 'saved-item' as CardId,
  userId: 'user',
  title: 'Emberglass Dagger',
  createdAt: 1,
  updatedAt: 1,
};

function renderSavedCards(cards: SavedCard[]) {
  const library = {
    cards,
    status: 'ready' as const,
    save: async () => savedCard,
    remove: async () => {},
  };

  return renderToStaticMarkup(
    <CardLibraryContext.Provider value={library}>
      <SavedCards />
    </CardLibraryContext.Provider>,
  );
}

describe('SavedCards', () => {
  it('renders a group heading and saved card titles', () => {
    const html = renderSavedCards([savedCard]);

    expect(html).toContain('Items');
    expect(html).toContain('Emberglass Dagger');
  });

  it('renders the in-character empty line when there are no cards', () => {
    expect(renderSavedCards([])).toContain('Nothing pinned to my wall yet.');
  });
});
