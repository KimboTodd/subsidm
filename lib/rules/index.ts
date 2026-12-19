import { BedrockAgentRuntimeClient } from '@aws-sdk/client-bedrock-agent-runtime';
import { awsCredentialsProvider } from '@vercel/oidc-aws-credentials-provider';

import { bedrockRulesConfiguration, bedrockRulesSource } from './bedrock';
import { memoryRulesSource } from './memory';
import { withRulesFallback } from './ranking';
import type { RulesSource } from './types';

export const memoryRules = memoryRulesSource();

export function createRulesSource(
  env: Partial<NodeJS.ProcessEnv> = process.env,
): RulesSource {
  if (
    env.NODE_ENV === 'test' ||
    env.VITEST ||
    env.AI_MODEL?.startsWith('mock:')
  ) {
    return memoryRules;
  }
  const config = bedrockRulesConfiguration(env);
  if (!config) return memoryRules;

  const client = new BedrockAgentRuntimeClient({
    region: config.region,
    maxAttempts: 1,
    credentials: env.AWS_ROLE_ARN
      ? awsCredentialsProvider({ roleArn: env.AWS_ROLE_ARN })
      : undefined,
  });
  return withRulesFallback(
    bedrockRulesSource({ client, knowledgeBaseId: config.knowledgeBaseId }),
    memoryRules,
  );
}

export const rules = createRulesSource();
