import { z } from 'zod';

import { defineCardType } from '../define';
import { lines } from '../text';

const namesSchema = z
  .object({
    theme: z.string().describe('Describe the theme of the names.'),
    names: z
      .array(
        z
          .object({
            name: z.string().describe('Give one name.'),
            note: z
              .string()
              .optional()
              .describe('Add a brief note about the name.'),
          })
          .describe('Give a name and an optional note.'),
      )
      .min(1)
      .max(20)
      .describe('Provide between 1 and 20 names.'),
  })
  .describe('Name list data.');

export const namesCard = defineCardType({
  kind: 'names',
  label: 'Names',
  version: 1,
  description: 'Create a names card when the DM asks for a list of names.',
  schema: namesSchema,
  title: data => data.theme,
  toText: data =>
    lines(
      data.names
        .map(
          ({ name, note }) => `- ${name}${note ? ` — ${note}` : ''}`,
        )
        .join('\n'),
    ),
});
