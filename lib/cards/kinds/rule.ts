import { z } from 'zod';

import { SRD_ATTRIBUTION } from '../../rules/attribution';
import { defineCardType } from '../define';
import { lines } from '../text';

const ruleSchema = z.object({
  query: z.string(),
  passages: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        path: z.array(z.string()),
        text: z.string(),
      }),
    )
    .min(1)
    .max(4),
});

export const ruleCard = defineCardType({
  kind: 'rule',
  label: 'Rule',
  version: 1,
  description: 'Quote rules from the SRD 5.2.1.',
  createTool: false,
  schema: ruleSchema,
  title: ({ query, passages }) => passages[0]?.title ?? query,
  toText: ({ passages }) =>
    lines(
      ...passages.map(({ path, text }) =>
        lines(`### ${path.join(' › ')}`, text),
      ),
      SRD_ATTRIBUTION,
    ),
});
