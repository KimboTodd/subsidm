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
import { cardToolName, type CardKind } from '../cards/registry';
import { cardTools } from '../cards/tools';
import { chatProviderOptions, getChatModel } from './model';

function streamMockReply(prompt: string, history: ModelMessage[] = []) {
  vi.stubEnv('AI_MODEL', 'mock:dm');
  vi.stubEnv('OPENAI_API_KEY', '');

  return streamText({
    model: getChatModel(),
    providerOptions: chatProviderOptions,
    messages: [...history, { role: 'user', content: prompt }],
    tools: cardTools(),
    stopWhen: stepCountIs(2),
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

  it('streams Markdown for rules questions', async () => {
    const reply = await streamMockReply('What is the rule for grappling?').text;

    expect(reply).toContain('## Grappling');
    expect(reply).toMatch(/^- /m);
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
    const reply = await streamMockReply(
      `${exampleMessages[1].message}grappling`,
    ).text;

    expect(reply).toContain('## Grappling');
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
