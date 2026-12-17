import {
  readUIMessageStream,
  stepCountIs,
  streamText,
  type ModelMessage,
} from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  exampleMessages,
  initCharacterInput,
} from '../../components/initMessages';
import { cardFixtures } from '../cards/fixtures';
import {
  cardFromToolPart,
  cardToolName,
  type CardKind,
} from '../cards/registry';
import { cardTools } from '../cards/tools';
import { rules } from '../rules';
import { rulesTools } from '../rules/tool';
import { chatProviderOptions, getChatModel } from './model';

function streamMockReply(prompt: string, history: ModelMessage[] = []) {
  vi.stubEnv('AI_MODEL', 'mock:dm');
  vi.stubEnv('OPENAI_API_KEY', '');

  return streamText({
    model: getChatModel(),
    providerOptions: chatProviderOptions,
    messages: [...history, { role: 'user', content: prompt }],
    tools: { ...cardTools(), ...rulesTools(rules) },
    stopWhen: stepCountIs(3),
  });
}

async function expectMockCard(
  prompt: string,
  kind: CardKind,
  history?: ModelMessage[],
) {
  const steps = await streamMockReply(prompt, history).steps;

  expect(steps).toHaveLength(2);
  expect(steps[0].finishReason).toBe('tool-calls');
  expect(steps[0].toolResults).toMatchObject([
    {
      toolName: cardToolName(kind),
      output: { kind, data: cardFixtures[kind] },
    },
  ]);
  expect(steps[0].text).toBe('');
  expect(steps[1].toolCalls).toEqual([]);
  expect(steps[1].text).toBe('Behold, fresh from my quill.');

  return steps[1].response.messages;
}

describe('mock chat model', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each<[string, CardKind]>([
    ['character', 'character'],
    ['npc', 'npc'],
    ['innkeeper', 'npc'],
    ['shopkeeper', 'npc'],
    ['villager', 'npc'],
    ['name', 'names'],
    ['names', 'names'],
    ['place', 'location'],
    ['room', 'location'],
    ['location', 'location'],
    ['tavern', 'location'],
    ['item', 'item'],
    ['weapon', 'item'],
    ['armor', 'item'],
    ['loot', 'item'],
    ['treasure', 'item'],
    ['potion', 'item'],
  ])('streams a card for the keyword %s', async (keyword, kind) => {
    await expectMockCard(`Make me a ${keyword}.`, kind);
  });

  it('streams a character card for a grappling-themed character request', async () => {
    const steps = await streamMockReply(
      'make me a character who loves grappling',
    ).steps;

    expect(steps[0].toolResults).toMatchObject([
      {
        toolName: 'create_character',
        output: { kind: 'character', data: cardFixtures.character },
      },
    ]);
  });

  it('streams an error on the tool part for broken character prompts', async () => {
    const result = streamMockReply('Please create a broken character');
    const onError = vi.fn();
    const messages = await Array.fromAsync(
      readUIMessageStream({
        stream: result.toUIMessageStream(),
        onError,
        terminateOnError: true,
      }),
    );

    expect(onError).not.toHaveBeenCalled();
    expect(messages.at(-1)?.parts).toContainEqual(
      expect.objectContaining({
        type: 'tool-create_character',
        state: 'output-error',
        input: expect.objectContaining({ level: 0 }),
      }),
    );
  });

  it('streams the SRD passage and one in-character ruling', async () => {
    const result = streamMockReply(
      'Can a grappled creature still cast spells?',
    );
    const messages = await Array.fromAsync(
      readUIMessageStream({
        stream: result.toUIMessageStream(),
        terminateOnError: true,
      }),
    );
    const parts = messages.at(-1)?.parts ?? [];
    const card = parts.map(cardFromToolPart).find(Boolean);

    expect(parts.map(part => part.type)).toEqual([
      'step-start',
      'tool-lookup_rule',
      'step-start',
      'text',
    ]);
    expect(card).toMatchObject({
      ok: true,
      card: {
        kind: 'rule',
        data: {
          query: 'grappled',
          passages: [
            expect.objectContaining({
              title: 'Grappled [Condition]',
              text: expect.stringContaining('Your Speed is 0'),
            }),
            ...Array.from({ length: 3 }, () => expect.any(Object)),
          ],
        },
      },
    });
    expect(await result.text).toBe(
      "The Grappled condition doesn't stop spellcasting, master; it sets your Speed to 0.",
    );
  });

  it('leaves a missing rule to the DM without a card or tool error', async () => {
    const result = streamMockReply('What is the rule for quuxzork?');
    const messages = await Array.fromAsync(
      readUIMessageStream({
        stream: result.toUIMessageStream(),
        terminateOnError: true,
      }),
    );
    const parts = messages.at(-1)?.parts ?? [];

    expect(parts).toContainEqual(
      expect.objectContaining({
        type: 'tool-lookup_rule',
        state: 'output-available',
        output: { found: false, query: 'quuxzork' },
      }),
    );
    expect(parts.every(part => cardFromToolPart(part) === null)).toBe(true);
    expect(await result.text).toBe(
      "The SRD doesn't cover that one, master, so any ruling is the DM's call.",
    );
  });

  it.each([exampleMessages[0].message, initCharacterInput])(
    'streams a character card for the starter %s',
    async prompt => {
      await expectMockCard(prompt, 'character');
    },
  );

  it('prefers character cards over name and location details', async () => {
    await expectMockCard(
      `${initCharacterInput}The name is Ada, raised in a tavern.`,
      'character',
    );
  });

  it('streams a location card for the place preset', async () => {
    await expectMockCard(exampleMessages[2].message, 'location');
  });

  it('matches the rule preset when followed by a topic', async () => {
    const steps = await streamMockReply(
      `${exampleMessages[1].message}grappling`,
    ).steps;

    expect(steps[0].toolResults).toMatchObject([
      {
        toolName: 'lookup_rule',
        output: { kind: 'rule', data: { query: 'grappling' } },
      },
    ]);
    expect(steps[1].text).toContain('Grappling');
  });

  it('prioritizes explicit rule requests over card keywords', async () => {
    const steps = await streamMockReply('What are the rules for a character?')
      .steps;

    expect(steps[0].toolCalls).toMatchObject([
      {
        toolName: 'lookup_rule',
        input: { query: 'a character' },
      },
    ]);
  });

  it('keeps the fallback for prompts without a whole-word match', async () => {
    const reply = await streamMockReply('What do the characters see?').text;

    expect(reply).toContain('The old road winds');
    expect(reply).toContain('```text');
  });

  it('creates another card after an earlier turn already created one', async () => {
    const firstPrompt = 'Make me an innkeeper.';
    const history = await expectMockCard(firstPrompt, 'npc');

    await expectMockCard('Make me a potion.', 'item', [
      { role: 'user', content: firstPrompt },
      ...history,
    ]);
  });
});
