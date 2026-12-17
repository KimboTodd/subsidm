import { tool, type ToolSet } from 'ai';
import { z } from 'zod';

import { ruleCard } from '../cards/kinds/rule';
import { LOOKUP_RULE_TOOL_NAME, type CardData } from '../cards/registry';
import type { RulesSource } from './types';

export type RuleLookupOutput =
  | { kind: 'rule'; version: number; data: CardData<'rule'> }
  | { found: false; query: string };

export function rulesTools(rules: RulesSource) {
  return {
    [LOOKUP_RULE_TOOL_NAME]: tool({
      description:
        'Look up the 2024 D&D rules (SRD 5.2.1). Pass rule terms, not the whole question: "grappled", "opportunity attack", "cover".',
      inputSchema: z.object({ query: z.string().trim().min(2).max(80) }),
      execute: async ({ query }): Promise<RuleLookupOutput> => {
        const passages = (await rules.search(query, { limit: 4 })).slice(0, 4);
        return passages.length
          ? {
              kind: ruleCard.kind,
              version: ruleCard.version,
              data: { query, passages },
            }
          : { found: false, query };
      },
    }),
  } satisfies ToolSet;
}
