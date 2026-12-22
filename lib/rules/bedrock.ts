import {
  RetrieveCommand,
  type RetrieveCommandOutput,
} from '@aws-sdk/client-bedrock-agent-runtime';

import { RULES_KNOWLEDGE_BASE_REGION } from '../aws';
import { readRulePassages } from './corpus';
import type { RulePassage, RulesSource } from './types';

interface RetrieveClient {
  send(
    command: RetrieveCommand,
    options: { abortSignal: AbortSignal },
  ): Promise<RetrieveCommandOutput>;
}

export function bedrockRulesConfiguration(
  env: Partial<NodeJS.ProcessEnv> = process.env,
) {
  const knowledgeBaseId = env.RULES_BEDROCK_KNOWLEDGE_BASE_ID?.trim();
  return knowledgeBaseId
    ? { knowledgeBaseId, region: RULES_KNOWLEDGE_BASE_REGION }
    : undefined;
}

export function bedrockRulesSource({
  client,
  knowledgeBaseId,
  timeoutMs = 1_500,
}: {
  client: RetrieveClient;
  knowledgeBaseId: string;
  timeoutMs?: number;
}): RulesSource {
  let corpus: Promise<Map<string, RulePassage>> | undefined;

  return {
    async search(query, { limit = 4 } = {}) {
      const text = query.trim();
      if (!text || limit <= 0) return [];

      const command = new RetrieveCommand({
        knowledgeBaseId,
        retrievalQuery: { text },
        retrievalConfiguration: {
          managedSearchConfiguration: {
            numberOfResults: Math.min(limit * 3, 100),
          },
        },
      });

      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Bedrock rule retrieval timed out'));
        }, timeoutMs);
      });
      let response: RetrieveCommandOutput;
      try {
        response = await Promise.race([
          client.send(command, { abortSignal: controller.signal }),
          timeout,
        ]);
      } finally {
        clearTimeout(timer);
      }

      const ids = new Set<string>();
      for (const hit of response.retrievalResults ?? []) {
        const id = hit.metadata?.passage_id;
        if (typeof id === 'string') ids.add(id);
      }
      if (!ids.size) return [];

      corpus ??= readRulePassages()
        .then(
          passages => new Map(passages.map(passage => [passage.id, passage])),
        )
        .catch(error => {
          corpus = undefined;
          throw error;
        });
      const bundled = await corpus;
      const passages: RulePassage[] = [];
      for (const id of ids) {
        const passage = bundled.get(id);
        if (passage) passages.push(passage);
        if (passages.length === limit) break;
      }
      return passages;
    },
  };
}
