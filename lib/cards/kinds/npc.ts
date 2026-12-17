import { z } from 'zod';

import { defineCardType } from '../define';
import { field, lines } from '../text';

const npcSchema = z
  .object({
    name: z.string().describe('Give the NPC a name.'),
    role: z.string().describe('State the NPC’s role in the story.'),
    appearance: z.string().describe('Describe the NPC’s appearance.'),
    personality: z.string().describe('Describe the NPC’s personality.'),
    motivation: z.string().describe('State what the NPC wants.'),
    secret: z.string().optional().describe('Add a secret when one matters.'),
    voice: z.string().optional().describe('Describe the NPC’s voice.'),
  })
  .describe('Non-player character data.');

export const npcCard = defineCardType({
  kind: 'npc',
  label: 'NPC',
  version: 1,
  description:
    'Create an NPC card when the DM asks for a non-player character.',
  schema: npcSchema,
  title: data => data.name,
  toText: data =>
    lines(
      data.role,
      field('Appearance', data.appearance),
      field('Personality', data.personality),
      field('Motivation', data.motivation),
      data.secret && field('Secret', data.secret),
      data.voice && field('Voice', data.voice),
    ),
});
