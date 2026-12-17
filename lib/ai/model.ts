import { createOpenAI } from '@ai-sdk/openai';
import { createProviderRegistry, type LanguageModel } from 'ai';

import { createMockProvider } from './mock';

export const DEFAULT_MODEL = 'openai:gpt-5-mini';

export const chatProviderOptions = { openai: { store: false } };

export function getChatModel(opts?: { openaiApiKey?: string }): LanguageModel {
  const registry = createProviderRegistry({
    openai: createOpenAI({
      apiKey: opts?.openaiApiKey || process.env.OPENAI_API_KEY,
    }),
    mock: createMockProvider(),
  });

  return registry.languageModel(
    (process.env.AI_MODEL ?? DEFAULT_MODEL) as
      | `openai:${string}`
      | `mock:${string}`,
  );
}
