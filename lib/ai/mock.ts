import { customProvider, simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';

import { cardFixtures } from '../cards/fixtures';
import {
  cardToolName,
  LOOKUP_RULE_TOOL_NAME,
  type CardKind,
} from '../cards/registry';

const cardKeywords: ReadonlyArray<[CardKind, RegExp]> = [
  ['character', /\bcharacter\b/i],
  ['npc', /\b(npc|innkeeper|shopkeeper|villager)\b/i],
  ['names', /\bnames?\b/i],
  ['location', /\b(place|room|location|tavern)\b/i],
  ['item', /\b(item|weapon|armor|loot|treasure|potion)\b/i],
];

function rulesQuery(
  input: string,
  hasCardKeyword: boolean,
): string | undefined {
  if (/\brules?\b/i.test(input)) {
    return (
      input
        .replace(/^.*?\brules?\b\s*(?:for\b)?[\s:]*/i, '')
        .trim()
        .replace(/[.!?]+$/, '')
        .slice(0, 80) || 'rules'
    );
  }
  if (hasCardKeyword) return undefined;
  if (/\bgrappled\b/i.test(input)) return 'grappled';
  if (/\bgrappl(?:e|es|ing)\b/i.test(input)) return 'grappling';
  return undefined;
}

const fallbackReply =
  'The old road winds beneath a canopy of black pines.\n\n```text\nNorth gate: 80 ft\n```';

function abortableDelay(ms: number | null, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, ms ?? 0);

    function handleAbort() {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    }

    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

export function createMockProvider() {
  return customProvider({
    languageModels: {
      dm: new MockLanguageModelV4({
        doStream: async ({ prompt, abortSignal }) => {
          const lastUserIndex = prompt.findLastIndex(
            message => message.role === 'user',
          );
          const lastUserMessage = prompt[lastUserIndex];
          const input =
            lastUserMessage?.role === 'user'
              ? lastUserMessage.content
                  .flatMap(part => (part.type === 'text' ? [part.text] : []))
                  .join('')
              : '';
          const toolResult = prompt
            .slice(lastUserIndex + 1)
            .flatMap(message =>
              message.role === 'tool' ? message.content : [],
            )
            .findLast(part => part.type === 'tool-result');
          const broken = !toolResult && /\bbroken\b/i.test(input);
          const matchedCardKind = cardKeywords.find(([, keyword]) =>
            keyword.test(input),
          )?.[0];
          const ruleQuery = rulesQuery(input, matchedCardKind !== undefined);
          const query = !toolResult && !broken ? ruleQuery : undefined;
          const kind =
            toolResult || query
              ? undefined
              : broken
                ? 'character'
                : matchedCardKind;
          let reply = toolResult
            ? 'Behold, fresh from my quill.'
            : fallbackReply;
          if (toolResult?.toolName === LOOKUP_RULE_TOOL_NAME) {
            const output =
              toolResult.output.type === 'json'
                ? toolResult.output.value
                : null;
            if (
              output &&
              typeof output === 'object' &&
              'found' in output &&
              output.found === false
            ) {
              reply =
                "The SRD doesn't cover that one, master, so any ruling is the DM's call.";
            } else if (ruleQuery === 'grappled') {
              reply =
                "The Grappled condition doesn't stop spellcasting, master; it sets your Speed to 0.";
            } else if (ruleQuery === 'grappling') {
              reply =
                'Under Grappling, master, an Unarmed Strike can give the target the Grappled condition.';
            } else {
              reply =
                "The SRD passage is before you, master; any ruling it doesn't settle is the DM's call.";
            }
          }
          const toolCall = query
            ? { toolName: LOOKUP_RULE_TOOL_NAME, input: { query } }
            : kind
              ? {
                  toolName: cardToolName(kind),
                  input: broken
                    ? { ...cardFixtures.character, level: 0 }
                    : cardFixtures[kind],
                }
              : undefined;
          const wordChunks = toolCall
            ? []
            : (reply.match(/\S+\s*/g) ?? [reply]);
          const chunks = [
            ...(toolCall
              ? [
                  {
                    type: 'tool-call' as const,
                    toolCallId: crypto.randomUUID(),
                    toolName: toolCall.toolName,
                    input: JSON.stringify(toolCall.input),
                  },
                ]
              : [
                  { type: 'text-start' as const, id: 'mock-text' },
                  ...wordChunks.map(delta => ({
                    type: 'text-delta' as const,
                    id: 'mock-text',
                    delta,
                  })),
                  { type: 'text-end' as const, id: 'mock-text' },
                ]),
            {
              type: 'finish' as const,
              finishReason: {
                unified: toolCall ? ('tool-calls' as const) : ('stop' as const),
                raw: undefined,
              },
              usage: {
                inputTokens: {
                  total: input.length,
                  noCache: input.length,
                  cacheRead: undefined,
                  cacheWrite: undefined,
                },
                outputTokens: {
                  total: wordChunks.length,
                  text: wordChunks.length,
                  reasoning: undefined,
                },
              },
            },
          ];

          return {
            stream: simulateReadableStream({
              chunks,
              initialDelayInMs: 300,
              chunkDelayInMs: 40,
              _internal: {
                delay: ms => abortableDelay(ms, abortSignal),
              },
            }),
          };
        },
      }),
    },
  });
}
