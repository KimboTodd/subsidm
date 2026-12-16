import { customProvider, generateId, simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';

import { cardFixtures } from '../cards/fixtures';
import { cardToolName, type CardKind } from '../cards/registry';

const cardKeywords: ReadonlyArray<[CardKind, RegExp]> = [
  ['character', /\bcharacter\b/i],
  ['npc', /\b(npc|innkeeper|shopkeeper|villager)\b/i],
  ['names', /\bnames?\b/i],
  ['location', /\b(place|room|location|tavern)\b/i],
  ['item', /\b(item|weapon|armor|loot|treasure|potion)\b/i],
];

const rulesKeyword = /\brules?\b/i;

function replyForPrompt(input: string) {
  if (rulesKeyword.test(input)) {
    return [
      '## Grappling',
      '',
      '- Make a Strength (Athletics) check opposed by the target’s Athletics or Acrobatics.',
      '- On a success, the target is `grappled` and its speed becomes 0.',
    ].join('\n');
  }

  return [
    'The old road winds beneath a canopy of black pines.',
    '',
    '```text',
    'North gate: 80 ft',
    '```',
  ].join('\n');
}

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
          const hasToolResult = prompt
            .slice(lastUserIndex + 1)
            .some(
              message =>
                message.role === 'tool' &&
                message.content.some(part => part.type === 'tool-result'),
            );
          const broken = !hasToolResult && /\bbroken\b/i.test(input);
          const kind = hasToolResult
            ? undefined
            : broken
              ? 'character'
              : rulesKeyword.test(input)
                ? undefined
                : cardKeywords.find(([, keyword]) => keyword.test(input))?.[0];
          const reply = hasToolResult
            ? 'Behold, fresh from my quill.'
            : replyForPrompt(input);
          const wordChunks = kind ? [] : (reply.match(/\S+\s*/g) ?? [reply]);
          const chunks = [
            ...(kind
              ? [
                  {
                    type: 'tool-call' as const,
                    toolCallId: generateId(),
                    toolName: cardToolName(kind),
                    input: JSON.stringify(
                      broken
                        ? { ...cardFixtures.character, level: 0 }
                        : cardFixtures[kind],
                    ),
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
                unified: kind ? ('tool-calls' as const) : ('stop' as const),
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
