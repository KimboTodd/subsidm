import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { cardFixtures } from '../../lib/cards/fixtures';
import { getCardType, parseCard } from '../../lib/cards/registry';

import { FallbackCard } from './card-status';
import { CardView } from './card-view';

vi.mock('@/lib/utils', () => import('../../lib/utils'));

it.each([
  ['character', 'Lyra Shadowbrook', 'Spellbook'],
  ['npc', 'Mara Vell', 'She once served as a royal courier.'],
  [
    'names',
    'Names for a misty riverside village',
    'A quiet settlement among marsh reeds.',
  ],
  ['location', 'The Lantern Room', 'Rain taps on the roof.'],
  ['item', 'Emberglass Dagger', '50 gp'],
] as const)('renders the %s fixture', (kind, title, field) => {
  const result = parseCard({
    kind,
    version: getCardType(kind)?.version,
    data: cardFixtures[kind],
  });
  if (!result.ok) throw new Error('Expected a valid fixture');

  const html = renderToStaticMarkup(<CardView card={result.card} />);

  expect(html).toContain(`>${title}</h3>`);
  expect(html).toContain(field);
});

it.each([
  ['retired', 'retired'],
  ['item', 'old'],
])('renders a fallback for unreadable %s data', (kind, label) => {
  const result = parseCard({ kind, version: 1, data: { unreadable: true } });
  if (result.ok) throw new Error('Expected an unreadable card');

  const html = renderToStaticMarkup(<FallbackCard result={result} />);

  expect(html).toContain(
    `My ink smudged; I can&#x27;t read this ${label} card.`,
  );
  expect(html).toContain('<details class=');
  expect(html).not.toContain(' open=');
  expect(html).toContain('unreadable');
});
