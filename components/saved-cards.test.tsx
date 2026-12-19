import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { cardFixtures } from '../lib/cards/fixtures';
import type { CardId, SavedCard } from '../lib/cards/library';
import { itemCard } from '../lib/cards/kinds/item';
import { CardLibraryContext } from '../lib/cards/use-card-library';

import { SavedCards } from './saved-cards';

vi.mock('@/app/actions/cardActions', () => ({
  listCards: vi.fn(),
  removeCard: vi.fn(),
  saveCard: vi.fn(),
}));
vi.mock('@/components/cards/card-view', () => ({
  CardView: () => null,
}));
vi.mock('@/components/ui/button', () => import('./ui/button'));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));
vi.mock('@/components/ui/icons', () => ({
  IconTrash: () => null,
}));
vi.mock('@/lib/cards/registry', () => import('../lib/cards/registry'));
vi.mock(
  '@/lib/cards/use-card-library',
  () => import('../lib/cards/use-card-library'),
);
vi.mock('@/lib/utils', () => import('../lib/utils'));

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

function renderSavedCards(
  cards: SavedCard[],
  status: 'ready' | 'error' = 'ready',
) {
  const library = {
    cards,
    status,
    retry: vi.fn(),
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

    expect(html).toContain('Item');
    expect(html).toContain('Emberglass Dagger');
  });

  it('renders the in-character empty line when there are no cards', () => {
    expect(renderSavedCards([])).toContain('Nothing pinned to my wall yet.');
  });

  it('shows a load error and Retry instead of the empty wall', () => {
    const html = renderSavedCards([], 'error');
    expect(html).toContain('Couldn&#x27;t load saved cards.');
    expect(html).toMatch(/<button[^>]*>Retry<\/button>/);
    expect(html).not.toContain('Nothing pinned to my wall yet.');
  });
});
