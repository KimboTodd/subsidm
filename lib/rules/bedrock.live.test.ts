import { BedrockAgentRuntimeClient } from '@aws-sdk/client-bedrock-agent-runtime';
import { expect, it } from 'vitest';

import { bedrockRulesConfiguration, bedrockRulesSource } from './bedrock';
import { goldenQueries } from './golden-queries';
import {
  evaluateHeldout,
  evaluateRulesQueries,
  printRulesEval,
} from './heldout-eval';
import { memoryRulesSource } from './memory';
import { fusedRulesSource } from './ranking';

const config =
  process.env.RULES_BEDROCK_LIVE_EVAL === '1' && bedrockRulesConfiguration();

it(
  'compares live Bedrock and fusion with MiniSearch',
  { timeout: 180_000 },
  async ({ skip }) => {
    if (!config) return skip();

    const client = new BedrockAgentRuntimeClient({
      region: config.region,
      maxAttempts: 1,
    });
    try {
      try {
        await client.config.credentials();
      } catch {
        return skip();
      }

      const memory = memoryRulesSource();
      const bedrock = bedrockRulesSource({
        client,
        knowledgeBaseId: config.knowledgeBaseId,
      });
      const fused = fusedRulesSource([memory, bedrock]);
      for (const [label, source] of [
        ['MiniSearch', memory],
        ['Bedrock', bedrock],
        ['Fused', fused],
      ] as const) {
        for (const result of await evaluateHeldout(source)) {
          printRulesEval(`${label} ${result.input}`, result, {
            showLatency: true,
          });
        }
        const golden = await evaluateRulesQueries(source, goldenQueries);
        printRulesEval(`${label} golden`, golden, { showLatency: true });
      }
      const results = await bedrock.search('prone condition', { limit: 3 });
      expect(results.map(({ id }) => id)).toContain(
        'rules-glossary/rules-definitions/prone-condition',
      );
    } finally {
      client.destroy();
    }
  },
);
