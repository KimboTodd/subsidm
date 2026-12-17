import { customProvider, simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';

const characterReply = JSON.stringify(
  {
    Name: 'Mock Brindle',
    Race: 'Half-Elf',
    Class: 'Wizard',
    Alignment: 'Lawful Good',
    Bio: 'Mock Brindle was born to a human mother and an elven father, who were both powerful wizards. From a young age, Brindle showed great promise in magic, quickly surpassing their peers in their studies. Brindle left home to study at a prestigious wizarding school, where they excelled in their classes and became known for quick thinking and problem-solving. After graduation, Brindle set out on a quest to rid the world of dark magic and bring justice to those who had been wronged.',
    Appearance:
      'Mock Brindle has long, curly brown hair and piercing green eyes. They wear a long, flowing robe in shades of blue and green, and carry a staff adorned with a crystal at the top.',
    Abilities: {
      Strength: { base: 8, modifier: '-1' },
      Dexterity: { base: 14, modifier: '+2' },
      Constitution: { base: 12, modifier: '+1' },
      Intelligence: { base: 18, modifier: '+4' },
      Wisdom: { base: 10, modifier: '0' },
      Charisma: { base: 14, modifier: '+2' },
    },
    Proficiencies: {
      'Saving Throws': {
        Intelligence: 6,
        Wisdom: 2,
      },
      Skills: {
        Arcana: 6,
        History: 6,
        Investigation: 6,
        Perception: 2,
      },
      Armor: 'None',
      Weapons: 'Daggers, darts, slings, quarterstaffs, light crossbows',
      Tools: 'None',
      Languages: 'Common, Elvish, Draconic',
    },
    Spells: {
      Cantrips: ['Fire Bolt', 'Mage Hand', 'Prestidigitation', 'Ray of Frost'],
      '1st Level': ['Magic Missile', 'Shield', 'Charm Person'],
    },
    Equipment: [
      'Spellbook',
      'Component pouch',
      'Backpack',
      'Bedroll',
      'Rations (5 days)',
      'Waterskin',
      '10 gold pieces',
    ],
  },
  null,
  2,
);

function replyForPrompt(input: string) {
  const normalizedInput = input.toLowerCase();

  if (/\bbroken\b/.test(normalizedInput)) {
    return '{"Name":"Mock Brindle","Race":"Half-Elf"';
  }

  if (/\bcharacter\b/.test(normalizedInput)) {
    return characterReply;
  }

  if (/\brules?\b/.test(normalizedInput)) {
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
          const lastUserMessage = [...prompt]
            .reverse()
            .find(message => message.role === 'user');
          const input =
            lastUserMessage?.role === 'user'
              ? lastUserMessage.content
                  .flatMap(part => (part.type === 'text' ? [part.text] : []))
                  .join('')
              : '';
          const reply = replyForPrompt(input);
          const wordChunks = reply.match(/\S+\s*/g) ?? [reply];
          const chunks = [
            { type: 'text-start' as const, id: 'mock-text' },
            ...wordChunks.map(delta => ({
              type: 'text-delta' as const,
              id: 'mock-text',
              delta,
            })),
            { type: 'text-end' as const, id: 'mock-text' },
            {
              type: 'finish' as const,
              finishReason: { unified: 'stop' as const, raw: undefined },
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
