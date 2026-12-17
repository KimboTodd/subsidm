import { z } from 'zod';

import { defineCardType } from '../define';
import { lines, list } from '../text';

const locationSchema = z
  .object({
    name: z.string().describe('Give the location a name.'),
    type: z.string().describe('Classify the location.'),
    description: z.string().describe('Describe the location.'),
    senses: z
      .array(z.string().describe('Describe one sensory detail.'))
      .describe('List sensory details.'),
    features: z
      .array(z.string().describe('Describe one notable feature.'))
      .describe('List notable features.'),
    hooks: z
      .array(z.string().describe('Give one story hook.'))
      .describe('List story hooks.'),
  })
  .describe('Location data.');

export const locationCard = defineCardType({
  kind: 'location',
  label: 'Location',
  version: 1,
  description: 'Create a location card when the DM asks for a place.',
  schema: locationSchema,
  title: data => data.name,
  toText: data =>
    lines(
      data.type,
      data.description,
      list('Senses', data.senses),
      list('Features', data.features),
      list('Hooks', data.hooks),
    ),
});
