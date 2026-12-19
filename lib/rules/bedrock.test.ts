import {
  BedrockAgentRuntimeClient,
  type KnowledgeBaseRetrievalResult,
  type RetrieveCommand,
  type RetrieveCommandOutput,
} from '@aws-sdk/client-bedrock-agent-runtime';
import { expect, it, vi } from 'vitest';

import { bedrockRulesSource } from './bedrock';
import { readRulePassages } from './corpus';
import { createRulesSource } from './index';
import { memoryRulesSource } from './memory';
import { fusedRulesSource, withRulesFallback } from './ranking';
import type { RulePassage, RulesSource } from './types';

const knowledgeBaseId = 'ABCDEFGHIJ';
const prone = 'rules-glossary/rules-definitions/prone-condition';
const hide = 'rules-glossary/rules-definitions/hide-action';
const env = {
  RULES_BEDROCK_KNOWLEDGE_BASE_ID: knowledgeBaseId,
  RULES_BEDROCK_REGION: 'us-east-1',
};

function hit(id: string): KnowledgeBaseRetrievalResult {
  return { metadata: { passage_id: id }, content: { text: 'Remote text' } };
}

it('maps managed hits to bundled passages, deduplicating and keeping rank order', async () => {
  const send = vi
    .fn<(command: RetrieveCommand) => Promise<RetrieveCommandOutput>>()
    .mockResolvedValue({
      $metadata: {},
      retrievalResults: [
        { content: { text: 'No ID' } },
        hit('unknown-passage'),
        hit(hide),
        hit(hide),
        hit(prone),
        hit('rules-glossary/rules-definitions/help-action'),
      ],
    });
  const source = bedrockRulesSource({ client: { send }, knowledgeBaseId });
  const result = await source.search('  hiding prone  ', { limit: 2 });
  const bundled = await readRulePassages();
  expect(result).toEqual(
    [hide, prone].map(id => bundled.find(passage => passage.id === id)),
  );
  expect(send.mock.calls[0]?.[0].input).toEqual({
    knowledgeBaseId,
    retrievalQuery: { text: 'hiding prone' },
    retrievalConfiguration: {
      managedSearchConfiguration: { numberOfResults: 6 },
    },
  });
});

it('enables Bedrock only with both settings and outside mock or unit mode', async () => {
  const client: {
    send(command: RetrieveCommand): Promise<RetrieveCommandOutput>;
  } = BedrockAgentRuntimeClient.prototype;
  const runtimeSend = vi.spyOn(client, 'send').mockResolvedValue({
    $metadata: {},
    retrievalResults: [hit(hide)],
  });
  try {
    for (const settings of [
      {},
      { RULES_BEDROCK_KNOWLEDGE_BASE_ID: knowledgeBaseId },
      { RULES_BEDROCK_REGION: env.RULES_BEDROCK_REGION },
      { ...env, AI_MODEL: 'mock:dm' },
      { ...env, NODE_ENV: 'test' },
      { ...env, VITEST: 'true' },
    ] as const) {
      const passages = await createRulesSource(settings).search('prone', {
        limit: 1,
      });
      expect(passages.map(({ id }) => id)).toEqual([prone]);
    }
    expect(runtimeSend).not.toHaveBeenCalled();
    const passages = await createRulesSource(env).search('prone', { limit: 1 });
    expect(passages.map(({ id }) => id)).toEqual([hide]);
    expect(runtimeSend).toHaveBeenCalledTimes(1);
  } finally {
    runtimeSend.mockRestore();
  }
});

it('falls back to the same MiniSearch ranking on an error or no mapped hits', async () => {
  const opts = { limit: 3 };
  const memory = memoryRulesSource();
  const expected = await memory.search('prone', opts);
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({
      $metadata: {},
      retrievalResults: [hit('unknown')],
    });
  const source = withRulesFallback(
    bedrockRulesSource({ client: { send }, knowledgeBaseId }),
    memory,
  );
  await expect(source.search('prone', opts)).resolves.toEqual(expected);
  await expect(source.search('prone', opts)).resolves.toEqual(expected);
});

it('aborts a timed-out request and falls back even if the client never settles', async () => {
  const opts = { limit: 3 };
  const memory = memoryRulesSource();
  const expected = await memory.search('prone', opts);
  const send = vi
    .fn<
      (
        command: RetrieveCommand,
        options: { abortSignal: AbortSignal },
      ) => Promise<RetrieveCommandOutput>
    >()
    .mockImplementation(() => new Promise(() => {}));
  const source = withRulesFallback(
    bedrockRulesSource({ client: { send }, knowledgeBaseId, timeoutMs: 20 }),
    memory,
  );
  vi.useFakeTimers();
  try {
    const result = source.search('prone', opts);
    await vi.advanceTimersByTimeAsync(20);
    await expect(result).resolves.toEqual(expected);
    expect(send.mock.calls[0]?.[1].abortSignal.aborted).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

it('fuses reciprocal ranks, preferring a shared passage over either first hit', async () => {
  const passage = (id: string): RulePassage => ({
    id,
    title: id,
    path: [],
    text: id,
  });
  const rank = (...ids: string[]): RulesSource => ({
    search: async () => ids.map(passage),
  });
  const fused = fusedRulesSource([
    rank('local', 'shared'),
    rank('remote', 'shared'),
  ]);
  expect(
    (await fused.search('query', { limit: 2 })).map(({ id }) => id),
  ).toEqual(['shared', 'local']);
});
