import { describe, expect, it } from 'vitest';

import { rules } from './index';
import { tokenize, tokenizeQuery } from './memory';

it('stems related word forms consistently', () => {
  expect(tokenize('dropping')).toEqual(tokenize('drop'));
  expect(tokenize('falling')).toEqual(tokenize('fall'));
  expect(tokenize('grappled')).toEqual(tokenize('grapple'));
  expect(tokenize('grappling')).toEqual(tokenize('grapple'));
  expect(tokenize('dispelling')).toEqual(tokenize('dispel'));
  expect(tokenize('spells')).toEqual(tokenize('spell'));
});

it('expands a query alias only when all its stemmed tokens are present', () => {
  expect(tokenizeQuery('Are saves against death possible?')).toEqual([
    ...new Set([
      ...tokenize('Are saves against death possible?'),
      ...tokenize('saving throw'),
    ]),
  ]);
  expect(tokenizeQuery('Are saves possible?')).toEqual(
    tokenize('Are saves possible?'),
  );
  expect(tokenize('death saves')).toEqual(tokenize('death save'));
});

const goldenQueries = [
  [
    'Can a grappled creature still cast spells?',
    'rules-glossary/rules-definitions/grappled-condition',
  ],
  ['grapple speed', 'rules-glossary/rules-definitions/grappled-condition'],
  ['How can I escape a grapple?', 'rules-glossary/rules-definitions/grappling'],
  [
    'Does forced movement provoke an opportunity attack?',
    'playing-the-game/combat/melee-attacks/opportunity-attacks',
  ],
  ['What does half cover give me?', 'playing-the-game/combat/cover'],
  [
    'How high is the save DC to keep concentration?',
    'rules-glossary/rules-definitions/concentration',
  ],
  [
    'Does exhaustion reduce Speed?',
    'rules-glossary/rules-definitions/exhaustion-condition',
  ],
  [
    'How many hours of sleep does a long rest require?',
    'rules-glossary/rules-definitions/long-rest',
  ],
  ['Can I Ready a spell?', 'rules-glossary/rules-definitions/ready-action'],
  [
    'Is the first death save a Constitution save?',
    'playing-the-game/damage-and-healing/dropping-to-0-hit-points/death-saving-throws',
  ],
  [
    'Do temporary hit points stack?',
    'playing-the-game/damage-and-healing/temporary-hit-points/they-don-t-stack',
  ],
  [
    'What movement does difficult terrain cost?',
    'rules-glossary/rules-definitions/difficult-terrain',
  ],
  [
    'Does surprise stop my first turn?',
    'rules-glossary/rules-definitions/surprise',
  ],
  [
    "Can a creature see me if I'm invisible?",
    'rules-glossary/rules-definitions/invisible-condition',
  ],
  [
    'How long can I hold my breath?',
    'rules-glossary/rules-definitions/suffocation-hazard',
  ],
  [
    'What can an Unarmed Strike do besides damage?',
    'rules-glossary/rules-definitions/unarmed-strike',
  ],
  ['Can Magic Missile miss?', 'spells/spell-descriptions/magic-missile'],
  ['dispelling a spell', 'spells/spell-descriptions/dispel-magic'],
  ['What does the Blur spell do?', 'spells/spell-descriptions/blur'],
  [
    "Does Counterspell expend the target's slot?",
    'spells/spell-descriptions/counterspell',
  ],
  ["What's the radius of Fireball?", 'spells/spell-descriptions/fireball'],
  [
    'How much can a Bag of Holding carry?',
    'magic-items/magic-items-a-z/bag-of-holding',
  ],
  ['How far can I throw a net?', 'equipment/adventuring-gear/net-1-gp'],
  ['How much does a net cost?', 'equipment/adventuring-gear/net-1-gp'],
  [
    'What can an adult black dragon do?',
    'monsters-A-Z/black-dragons/adult-black-dragon',
  ],
  ["What's a wolf's AC?", 'animals/wolf'],
  [
    'When can a rogue use Sneak Attack?',
    'classes/rogue/rogue-class-features/level-1-sneak-attack',
  ],
  [
    'What does Acolyte give me?',
    'character-origins/character-backgrounds/background-descriptions/acolyte',
  ],
  [
    'How many abilities do I pick for a custom background?',
    'gameplay-toolbox/creating-a-background/1-choose-abilities',
  ],
  [
    'Does a long rest remove exhaustion?',
    'rules-glossary/rules-definitions/exhaustion-condition',
  ],
  [
    'giant insect bonus actions',
    'spells/spell-descriptions/giant-insect/giant-insect',
  ],
  ['brown bear multiattack', 'animals/brown-bear'],
  [
    'figurine of wondrous power golden lions',
    'magic-items/magic-items-a-z/figurine-of-wondrous-power~2',
  ],
  ['Brown Bear armor class', 'animals/brown-bear'],
  ['owlbear hit points', 'monsters-A-Z/owlbear/owlbear'],
  ['How much damage does a wolf bite do?', 'animals/wolf'],
  [
    'What happens if damage drops me to 0 hit points?',
    'playing-the-game/damage-and-healing/dropping-to-0-hit-points',
  ],
  [
    'How much fall damage do I take?',
    'rules-glossary/rules-definitions/falling-hazard',
  ],
  [
    'Do I have advantage on my first attack roll?',
    'classes/barbarian/barbarian-class-features/level-2-reckless-attack',
  ],
] as const;

describe('bundled rules search', () => {
  it.each(goldenQueries)('%s', async (question, expectedId) => {
    const passages = await rules.search(question, { limit: 3 });
    expect(passages).toHaveLength(3);
    expect(passages.map(({ id }) => id)).toContain(expectedId);
  });

  it.each([
    ['Brown Bear armor class', 'animals/brown-bear', 'Brown Bear', '**AC** 11'],
    [
      'owlbear hit points',
      'monsters-A-Z/owlbear/owlbear',
      'Owlbear',
      '**HP** 59',
    ],
    [
      'How much damage does a wolf bite do?',
      'animals/wolf',
      'Wolf',
      '**_Bite._**',
    ],
  ] as const)(
    'returns the expected creature stat block for %s',
    async (question, expectedId, expectedTitle, expectedText) => {
      const passages = await rules.search(question, { limit: 3 });
      const passage = passages.find(({ id }) => id === expectedId);

      expect(passage?.title).toBe(expectedTitle);
      expect(passage?.text).toContain(expectedText);
    },
  );

  it.each([
    [
      'giant insect bonus actions',
      'spells/spell-descriptions/giant-insect/giant-insect',
      'Giant Insect',
      'Venomous Spew',
    ],
    [
      'brown bear multiattack',
      'animals/brown-bear',
      'Brown Bear',
      'Multiattack',
    ],
    [
      'figurine of wondrous power golden lions',
      'magic-items/magic-items-a-z/figurine-of-wondrous-power~2',
      'Figurine of Wondrous Power',
      'Golden Lions',
    ],
  ] as const)(
    'returns the expected stat-block content for %s',
    async (question, expectedId, expectedPath, expectedText) => {
      const passages = await rules.search(question, { limit: 3 });
      const passage = passages.find(({ id }) => id === expectedId);

      expect(passage?.path).toContain(expectedPath);
      expect(passage?.text).toContain(expectedText);
    },
  );

  it('returns no passages for unknown terms or blank queries', async () => {
    await expect(rules.search('quuxzork')).resolves.toEqual([]);
    await expect(rules.search('  ')).resolves.toEqual([]);
  });

  it('prefers exact surface titles for stemmed single-word queries', async () => {
    const passages = await rules.search('grappled', { limit: 4 });

    expect(passages[0]?.id).toBe(
      'rules-glossary/rules-definitions/grappled-condition',
    );
  });
});
