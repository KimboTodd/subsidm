import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { cardFixtures } from '../../lib/cards/fixtures';
import { itemCard } from '../../lib/cards/kinds/item';

import { CopyCardButton } from './copy-card-button';

vi.mock('@/lib/utils', () => import('../../lib/utils'));

const card = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
};

it('renders an accessible label', () => {
  const html = renderToStaticMarkup(<CopyCardButton card={card} />);

  expect(html).toContain('Copy card');
});
