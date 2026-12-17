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
  ['rule', 'Grappled [Condition]', '<em>Speed 0.</em>'],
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

it('renders the rule path, safely renders SRD tables, and collapses related passages', () => {
  const result = parseCard({
    kind: 'rule',
    version: 1,
    data: {
      ...cardFixtures.rule,
      passages: [
        ...cardFixtures.rule.passages,
        {
          id: 'playing-the-game/combat/cover',
          title: 'Cover',
          path: ['Playing the Game', 'Combat', 'Cover'],
          text: '<table><tbody><tr><td>Half</td><td>+2 bonus to AC and Dexterity saving throws</td></tr></tbody></table>\n\n<script>unsafe()</script>',
        },
      ],
    },
  });
  if (!result.ok) throw new Error('Expected a valid fixture');
  const html = renderToStaticMarkup(<CardView card={result.card} />);

  expect(html).toContain(
    'Rules Glossary › Rules Definitions › Grappled [Condition]',
  );
  expect(html).toMatch(
    /<em>Speed 0\.<\/em>[\s\S]*<details[^>]*><summary[^>]*>Grappling<\/summary>/,
  );
  expect(html).not.toMatch(/<details[^>]*\bopen\b/);
  expect(html).toContain('<table><tbody><tr><td>Half</td>');
  expect(html).not.toContain('unsafe()');
  expect(html).toContain(
    'href="https://www.dndbeyond.com/srd">SRD 5.2.1 · CC-BY-4.0</a>',
  );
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
