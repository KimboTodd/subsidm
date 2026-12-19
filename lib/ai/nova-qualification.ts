import { stepCountIs, streamText, type LanguageModel, type ToolSet } from 'ai';

import { cardToolName, parseCard } from '../cards/registry';
import {
  qualificationTurns,
  type QualificationTurn,
} from './nova-qualification-prompts';
import { SYSTEM_PROMPT } from './prompts';

type ToolCall = { id: string; name: string; argumentsValid: boolean };

async function measureTurn(
  turn: QualificationTurn,
  model: LanguageModel,
  tools: ToolSet,
  phase: 'cold' | 'warm',
) {
  const expectedTool = turn.expectedKind && cardToolName(turn.expectedKind);
  const toolCalls: ToolCall[] = [];
  const started = performance.now();
  let firstValidCardMs: number | null = null;
  let finalReplyMs: number | null = null;
  let invalidCards = 0;
  let firstTry = false;
  let completionError = false;
  let inputTokens = 0;
  let outputTokens = 0;
  let reply = '';

  const result = streamText({
    model,
    system: SYSTEM_PROMPT,
    messages: turn.messages,
    tools,
    stopWhen: stepCountIs(3),
    maxRetries: 0,
    timeout: 60_000,
    onError: () => {},
  });

  try {
    for await (const part of result.fullStream) {
      switch (part.type) {
        case 'start-step':
          reply = '';
          break;
        case 'text-delta':
          reply += part.text;
          break;
        case 'tool-call':
          toolCalls.push({
            id: part.toolCallId,
            name: part.toolName,
            argumentsValid: !('invalid' in part && part.invalid),
          });
          break;
        case 'tool-error':
          if (part.toolName.startsWith('create_')) invalidCards += 1;
          break;
        case 'tool-result': {
          if (!part.toolName.startsWith('create_')) break;
          const parsed = parseCard(part.output);
          if (!parsed.ok || `create_${parsed.card.kind}` !== part.toolName) {
            invalidCards += 1;
          } else {
            firstValidCardMs ??= performance.now() - started;
            const firstCall = toolCalls[0];
            if (
              part.toolName === expectedTool &&
              firstCall?.id === part.toolCallId &&
              firstCall.argumentsValid
            ) {
              firstTry = true;
            }
          }
          break;
        }
        case 'finish-step':
          inputTokens += part.usage.inputTokens ?? 0;
          outputTokens += part.usage.outputTokens ?? 0;
          break;
        case 'finish':
          if (reply.trim() && part.finishReason === 'stop') {
            finalReplyMs = performance.now() - started;
          }
          break;
        case 'error':
        case 'abort':
          completionError = true;
          break;
      }
    }
  } catch {
    completionError = true;
  }

  return {
    id: turn.id,
    expectedTool,
    phase,
    toolCalls,
    correctToolFirst:
      expectedTool === null ? null : toolCalls[0]?.name === expectedTool,
    firstTry: expectedTool === null ? null : firstTry,
    firstValidCardMs,
    finalReplyMs,
    inputTokens,
    outputTokens,
    invalidCards,
    textOnly:
      expectedTool === null
        ? !completionError && toolCalls.length === 0 && finalReplyMs !== null
        : null,
    completionError,
    reply,
  };
}

type TurnResult = Awaited<ReturnType<typeof measureTurn>>;

function p95(values: (number | null)[]) {
  const times = values.filter(value => value !== null).sort((a, b) => a - b);
  return times[Math.ceil(times.length * 0.95) - 1] ?? null;
}

function timing(turns: TurnResult[]) {
  return {
    turns: turns.length,
    cardSamples: turns.filter(turn => turn.firstValidCardMs !== null).length,
    finalReplySamples: turns.filter(turn => turn.finalReplyMs !== null).length,
    cardP95Ms: p95(turns.map(turn => turn.firstValidCardMs)),
    finalReplyP95Ms: p95(turns.map(turn => turn.finalReplyMs)),
  };
}

function summarize(turns: TurnResult[]) {
  const cardTurns = turns.filter(turn => turn.expectedTool !== null);
  const textTurns = turns.filter(turn => turn.expectedTool === null);
  const firstTryCards = cardTurns.filter(turn => turn.firstTry).length;
  const textOnlyCount = textTurns.filter(turn => turn.textOnly).length;
  const invalidCards = turns.reduce((sum, turn) => sum + turn.invalidCards, 0);
  const errors = turns.filter(turn => turn.completionError).length;
  const cold = timing(turns.filter(turn => turn.phase === 'cold'));
  const warm = timing(turns.filter(turn => turn.phase === 'warm'));
  const checks = {
    firstTryCards: firstTryCards / cardTurns.length >= 0.95,
    textOnly: textOnlyCount === textTurns.length,
    noInvalidCards: invalidCards === 0,
    allFinalReplies:
      cold.finalReplySamples + warm.finalReplySamples === turns.length,
    noStreamErrors: errors === 0,
    warmCardP95: warm.cardP95Ms !== null && warm.cardP95Ms <= 5_000,
    warmReplyP95:
      warm.finalReplyP95Ms !== null && warm.finalReplyP95Ms <= 8_000,
  };
  return {
    passed: Object.values(checks).every(Boolean),
    checks,
    cardTurns: cardTurns.length,
    firstTryCards,
    textTurns: textTurns.length,
    textOnlyCount,
    invalidCards,
    errors,
    inputTokens: turns.reduce((sum, turn) => sum + turn.inputTokens, 0),
    outputTokens: turns.reduce((sum, turn) => sum + turn.outputTokens, 0),
    cold,
    warm,
  };
}

export async function runNovaQualification() {
  if (process.env.RUN_BEDROCK_LIVE_CHECK !== '1')
    return { status: 'skipped' } as const;

  const { AI_MODEL, AWS_REGION, AWS_ROLE_ARN, AWS_BEARER_TOKEN_BEDROCK } =
    process.env;
  if (
    !AI_MODEL?.startsWith('bedrock:') ||
    !AI_MODEL.slice('bedrock:'.length).trim() ||
    !AWS_REGION?.trim()
  ) {
    throw new Error(
      'Set AI_MODEL to an explicit bedrock:<profile-id> and set AWS_REGION.',
    );
  }
  if (AWS_BEARER_TOKEN_BEDROCK?.trim()) {
    throw new Error(
      'Unset AWS_BEARER_TOKEN_BEDROCK to run this check with AWS credentials.',
    );
  }

  try {
    const credentials = AWS_ROLE_ARN
      ? (
          await import('@vercel/oidc-aws-credentials-provider')
        ).awsCredentialsProvider({ roleArn: AWS_ROLE_ARN })
      : (await import('@aws-sdk/credential-providers')).fromNodeProviderChain();
    const { accessKeyId, secretAccessKey } = await credentials();
    if (!accessKeyId || !secretAccessKey)
      throw new Error('Incomplete credentials');
  } catch {
    throw new Error(
      'AWS credential preflight failed. Configure an approved AWS profile, workload role, or Vercel OIDC role before retrying.',
    );
  }

  const [{ getChatModel }, { cardTools }, { rules }, { rulesTools }] =
    await Promise.all([
      import('./model'),
      import('../cards/tools'),
      import('../rules'),
      import('../rules/tool'),
    ]);
  const model = getChatModel();
  const tools = { ...cardTools(), ...rulesTools(rules) };
  const turns: TurnResult[] = [];
  for (const turn of qualificationTurns) {
    turns.push(
      await measureTurn(
        turn,
        model,
        tools,
        turns.length === 0 ? 'cold' : 'warm',
      ),
    );
  }
  return {
    status: 'completed',
    model: AI_MODEL,
    region: AWS_REGION,
    summary: summarize(turns),
    turns,
  } as const;
}
