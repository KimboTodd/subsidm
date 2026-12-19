import { afterEach, expect, it, vi } from 'vitest';

import { cardFixtures } from '../cards/fixtures';
import { getCardType } from '../cards/registry';
import { runNovaQualification } from './nova-qualification';
import { qualificationTurns } from './nova-qualification-prompts';

const { credentials, getChatModel, streamText } = vi.hoisted(() => ({
  credentials: vi.fn(),
  getChatModel: vi.fn(),
  streamText: vi.fn(),
}));

vi.mock('@aws-sdk/credential-providers', () => ({
  fromNodeProviderChain: () => credentials,
}));
vi.mock('./model', () => ({ getChatModel }));
vi.mock('ai', async importOriginal => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('defines eight turns per card kind and ten text-only turns with unique IDs', () => {
  expect(qualificationTurns).toHaveLength(50);
  expect(new Set(qualificationTurns.map(turn => turn.id)).size).toBe(50);
  const counts = Object.groupBy(
    qualificationTurns,
    turn => turn.expectedKind ?? 'text',
  );
  expect(
    Object.fromEntries(
      Object.entries(counts).map(([kind, turns]) => [kind, turns.length]),
    ),
  ).toEqual({
    character: 8,
    npc: 8,
    item: 8,
    location: 8,
    names: 8,
    text: 10,
  });
});

it('skips by default even when a Bedrock model and Region are configured', async () => {
  vi.stubEnv('RUN_BEDROCK_LIVE_CHECK', undefined);
  vi.stubEnv('AI_MODEL', 'bedrock:us.amazon.nova-2-lite-v1:0');
  vi.stubEnv('AWS_REGION', 'us-east-1');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);

  await expect(runNovaQualification()).resolves.toEqual({ status: 'skipped' });
  expect(fetch).not.toHaveBeenCalled();
  expect(credentials).not.toHaveBeenCalled();
  expect(getChatModel).not.toHaveBeenCalled();
});

it('requires an explicit Bedrock model and Region after opt-in', async () => {
  vi.stubEnv('RUN_BEDROCK_LIVE_CHECK', '1');
  vi.stubEnv('AI_MODEL', 'mock:dm');
  vi.stubEnv('AWS_REGION', undefined);

  await expect(runNovaQualification()).rejects.toThrow(
    'Set AI_MODEL to an explicit bedrock:<profile-id> and set AWS_REGION.',
  );
  expect(credentials).not.toHaveBeenCalled();
});

function enableOfflineCheck() {
  vi.stubEnv('RUN_BEDROCK_LIVE_CHECK', '1');
  vi.stubEnv('AI_MODEL', 'bedrock:us.amazon.nova-2-lite-v1:0');
  vi.stubEnv('AWS_REGION', 'us-east-1');
  vi.stubEnv('AWS_ROLE_ARN', undefined);
  vi.stubEnv('AWS_BEARER_TOKEN_BEDROCK', undefined);
}

it('makes no model calls if credential preflight fails', async () => {
  enableOfflineCheck();
  credentials.mockRejectedValue(new Error('no credentials'));

  await expect(runNovaQualification()).rejects.toThrow(
    'AWS credential preflight failed.',
  );
  expect(getChatModel).not.toHaveBeenCalled();
  expect(streamText).not.toHaveBeenCalled();
});

it('summarizes synthetic card and text streams and marks an incomplete turn as failing', async () => {
  enableOfflineCheck();
  credentials.mockResolvedValue({
    accessKeyId: 'offline',
    secretAccessKey: 'offline',
  });
  for (const { expectedKind, id } of qualificationTurns) {
    const toolName = expectedKind && `create_${expectedKind}`;
    const finishStep = {
      type: 'finish-step',
      usage: { inputTokens: 20, outputTokens: 10 },
    };
    streamText.mockReturnValueOnce({
      fullStream: [
        ...(expectedKind && toolName
          ? [
              { type: 'tool-call', toolCallId: id, toolName },
              {
                type: 'tool-result',
                toolCallId: id,
                toolName,
                output: {
                  kind: expectedKind,
                  version: getCardType(expectedKind)?.version,
                  data: cardFixtures[expectedKind],
                },
              },
              finishStep,
            ]
          : []),
        { type: 'start-step' },
        ...(id === 'text-10'
          ? [{ type: 'error' }]
          : [{ type: 'text-delta', text: 'At once, master.' }]),
        finishStep,
        { type: 'finish', finishReason: 'stop' },
      ],
    });
  }

  const report = await runNovaQualification();
  expect(report).toMatchObject({
    status: 'completed',
    summary: {
      passed: false,
      checks: {
        firstTryCards: true,
        textOnly: false,
        noInvalidCards: true,
        allFinalReplies: false,
        noStreamErrors: false,
        warmCardP95: true,
        warmReplyP95: true,
      },
      firstTryCards: 40,
      textOnlyCount: 9,
      inputTokens: 1800,
      outputTokens: 900,
      cold: { turns: 1, cardSamples: 1, finalReplySamples: 1 },
      warm: { turns: 49, cardSamples: 39, finalReplySamples: 48 },
    },
  });
});

it('counts rejected card tool calls as invalid even when a retry succeeds', async () => {
  enableOfflineCheck();
  credentials.mockResolvedValue({
    accessKeyId: 'offline',
    secretAccessKey: 'offline',
  });
  const invalidTurnId = qualificationTurns.find(
    turn => turn.expectedKind !== null,
  )?.id;

  for (const { expectedKind, id } of qualificationTurns) {
    const toolName = expectedKind && `create_${expectedKind}`;
    const finishStep = {
      type: 'finish-step',
      usage: { inputTokens: 20, outputTokens: 10 },
    };
    streamText.mockReturnValueOnce({
      fullStream: [
        ...(expectedKind && toolName
          ? [
              ...(id === invalidTurnId
                ? [
                    {
                      type: 'tool-call',
                      toolCallId: 'bad',
                      toolName,
                      invalid: true,
                    },
                    {
                      type: 'tool-error',
                      toolCallId: 'bad',
                      toolName,
                      error: new Error('invalid'),
                    },
                  ]
                : []),
              { type: 'tool-call', toolCallId: id, toolName },
              {
                type: 'tool-result',
                toolCallId: id,
                toolName,
                output: {
                  kind: expectedKind,
                  version: getCardType(expectedKind)?.version,
                  data: cardFixtures[expectedKind],
                },
              },
              finishStep,
            ]
          : []),
        { type: 'start-step' },
        { type: 'text-delta', text: 'At once, master.' },
        finishStep,
        { type: 'finish', finishReason: 'stop' },
      ],
    });
  }

  const report = await runNovaQualification();
  expect(report).toMatchObject({
    status: 'completed',
    summary: {
      passed: false,
      checks: {
        firstTryCards: true,
        noInvalidCards: false,
      },
      firstTryCards: 39,
      invalidCards: 1,
    },
  });
});
