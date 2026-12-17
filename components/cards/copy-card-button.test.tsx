import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { cardFixtures } from '../../lib/cards/fixtures';
import { itemCard } from '../../lib/cards/kinds/item';

import { CopyCardButton } from './copy-card-button';

const card = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
};

it('renders an accessible label', () => {
  const html = renderToStaticMarkup(<CopyCardButton card={card} />);

  expect(html).toContain('Copy card');
});
