import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock';
import { createOpenAI } from '@ai-sdk/openai';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { awsCredentialsProvider } from '@vercel/oidc-aws-credentials-provider';
import { createProviderRegistry, type LanguageModel } from 'ai';

import { AWS_REGION } from '../aws';
import { createMockProvider } from './mock';

export const DEFAULT_MODEL = 'openai:gpt-5-mini';

export const chatProviderOptions = { openai: { store: false } };

export function getChatModel(): LanguageModel {
  const model = process.env.AI_MODEL ?? DEFAULT_MODEL;
  const roleArn = process.env.AWS_ROLE_ARN;
  const registry = createProviderRegistry({
    openai: createOpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    }),
    mock: createMockProvider(),
    ...(model.startsWith('bedrock:') && {
      bedrock: createAmazonBedrock({
        region: AWS_REGION,
        credentialProvider: roleArn
          ? awsCredentialsProvider({ roleArn })
          : fromNodeProviderChain(),
      }),
    }),
  });

  return registry.languageModel(
    model as `openai:${string}` | `mock:${string}` | `bedrock:${string}`,
  );
}
