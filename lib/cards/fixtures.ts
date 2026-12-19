import type { CardData, CardKind } from './registry';

export const cardFixtures: { [K in CardKind]: CardData<K> } = {
  character: {
    name: 'Lyra Shadowbrook',
    species: 'Elf',
    class: 'Wizard',
    level: 1,
    armorClass: 12,
    maxHp: 7,
    alignment: 'Chaotic Good',
    background: 'Sage',
    appearance: 'A silver-haired elf in a blue traveling cloak.',
    bio: 'Lyra left her academy to investigate a trail of strange lights.',
    abilities: {
      strength: 8,
      dexterity: 14,
      constitution: 12,
      intelligence: 18,
      wisdom: 10,
      charisma: 13,
    },
    skills: ['Arcana', 'History'],
    equipment: ['Spellbook', 'Component pouch'],
    spells: ['Fire Bolt', 'Mage Hand'],
  },
  npc: {
    name: 'Mara Vell',
    role: 'Innkeeper',
    appearance: 'A broad-shouldered woman with a silver braid.',
    personality: 'Warm, observant, and difficult to surprise.',
    motivation: 'Keep the Lantern House safe for travelers.',
    secret: 'She once served as a royal courier.',
    voice: 'Low and measured, with a river-country lilt.',
  },
  names: {
    theme: 'Names for a misty riverside village',
    names: [
      { name: 'Reedmere', note: 'A quiet settlement among marsh reeds.' },
      { name: 'Mallowford' },
    ],
  },
  location: {
    name: 'The Lantern Room',
    type: 'Tavern common room',
    description: 'A snug room warmed by amber lamps and a peat fire.',
    senses: ['Smoke and spiced cider scent the air.', 'Rain taps on the roof.'],
    features: ['A cracked map hangs above the hearth.'],
    hooks: ['A patron recognizes the party’s sealed letter.'],
  },
  item: {
    name: 'Emberglass Dagger',
    category: 'weapon',
    rarity: 'uncommon',
    description: 'A black glass blade that glows faintly near open flame.',
    properties: ['Finesse', 'Light'],
    cost: '50 gp',
    weight: '1 lb.',
  },
  rule: {
    query: 'grappled',
    passages: [
      {
        id: 'rules-glossary/rules-definitions/grappled-condition',
        title: 'Grappled [Condition]',
        path: ['Rules Glossary', 'Rules Definitions', 'Grappled [Condition]'],
        text: "While you have the Grappled condition, you experience the following effects.\n\n_Speed 0._ Your Speed is 0 and can't increase.",
      },
      {
        id: 'rules-glossary/rules-definitions/grappling',
        title: 'Grappling',
        path: ['Rules Glossary', 'Rules Definitions', 'Grappling'],
        text: 'A creature can grapple another creature. Characters typically grapple by using an Unarmed Strike.',
      },
    ],
  },
};
