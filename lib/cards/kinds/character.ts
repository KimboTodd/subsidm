import { z } from 'zod';

import { defineCardType } from '../define';

const abilityScoresSchema = z
  .object({
    strength: z
      .number()
      .int()
      .min(1)
      .max(30)
      .describe('Set the character’s Strength score.'),
    dexterity: z
      .number()
      .int()
      .min(1)
      .max(30)
      .describe('Set the character’s Dexterity score.'),
    constitution: z
      .number()
      .int()
      .min(1)
      .max(30)
      .describe('Set the character’s Constitution score.'),
    intelligence: z
      .number()
      .int()
      .min(1)
      .max(30)
      .describe('Set the character’s Intelligence score.'),
    wisdom: z
      .number()
      .int()
      .min(1)
      .max(30)
      .describe('Set the character’s Wisdom score.'),
    charisma: z
      .number()
      .int()
      .min(1)
      .max(30)
      .describe('Set the character’s Charisma score.'),
  })
  .describe('Set all six ability scores from 1 to 30.');

const characterSchema = z
  .object({
    name: z.string().describe('Give the character a name.'),
    species: z.string().describe('Choose a 2024 species.'),
    class: z.string().describe('Choose a character class.'),
    level: z
      .number()
      .int()
      .min(1)
      .max(20)
      .describe('Set the character’s level from 1 to 20.'),
    alignment: z.string().describe('Choose the character’s alignment.'),
    background: z.string().describe('Choose the character’s background.'),
    appearance: z
      .string()
      .describe('Describe the character’s visible appearance.'),
    bio: z.string().describe('Summarize the character’s story.'),
    abilities: abilityScoresSchema.describe(
      'Set all six ability scores from 1 to 30.',
    ),
    skills: z
      .array(z.string().describe('Name a skill.'))
      .describe('List the character’s skills.'),
    equipment: z
      .array(z.string().describe('Name an item.'))
      .describe('List the character’s equipment.'),
    spells: z
      .array(z.string().describe('Name a spell.'))
      .describe('List spells, or use an empty array for non-casters.'),
  })
  .describe('Player character data.');

export const characterCard = defineCardType({
  kind: 'character',
  label: 'Character',
  version: 1,
  description:
    'Create a player character card when the DM asks for a character.',
  schema: characterSchema,
  title: data => data.name,
});
