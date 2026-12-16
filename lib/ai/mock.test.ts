import { streamText } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { chatProviderOptions, getChatModel } from './model';

async function streamMockReply(prompt: string) {
  vi.stubEnv('AI_MODEL', 'mock:dm');
  vi.stubEnv('OPENAI_API_KEY', '');

  const result = streamText({
    model: getChatModel(),
    providerOptions: chatProviderOptions,
    messages: [{ role: 'user', content: prompt }],
  });

  return result.text;
}

describe('mock chat model', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('streams character JSON that can be parsed', async () => {
    const reply = await streamMockReply('Please create a D&D character');
    const character = JSON.parse(reply);

    expect(character.Name).toBe('Mock Brindle');
  }, 15000);

  it('streams malformed JSON for broken character prompts', async () => {
    const reply = await streamMockReply('Please create a broken character');

    expect(() => JSON.parse(reply)).toThrow();
  });

  it('streams Markdown for rules questions', async () => {
    const reply = await streamMockReply('What is the rule for grappling?');

    expect(reply).toContain('## Grappling');
    expect(reply).toMatch(/^- /m);
  });
});
