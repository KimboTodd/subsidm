import { BedrockAgentRuntimeClient } from '@aws-sdk/client-bedrock-agent-runtime';
import { awsCredentialsProvider } from '@vercel/oidc-aws-credentials-provider';
import { expect, it, vi } from 'vitest';

import { RULES_KNOWLEDGE_BASE_REGION } from '../aws';
import { createRulesSource } from './index';

vi.mock('@aws-sdk/client-bedrock-agent-runtime', () => ({
  BedrockAgentRuntimeClient: vi.fn(class {}),
}));
vi.mock('@vercel/oidc-aws-credentials-provider', () => ({
  awsCredentialsProvider: vi.fn(),
}));

it('uses the pinned Rules Region and passes the Vercel OIDC provider when a role is set', () => {
  const roleArn = 'arn:aws:iam::123456789012:role/vercel';
  const credentials = vi.fn();
  vi.mocked(awsCredentialsProvider).mockReturnValue(credentials);

  createRulesSource({
    RULES_BEDROCK_KNOWLEDGE_BASE_ID: 'ABCDEFGHIJ',
    AWS_REGION: 'us-west-2',
    AWS_ROLE_ARN: roleArn,
  });

  expect(awsCredentialsProvider).toHaveBeenCalledWith({ roleArn });
  expect(BedrockAgentRuntimeClient).toHaveBeenCalledWith({
    region: RULES_KNOWLEDGE_BASE_REGION,
    maxAttempts: 1,
    credentials,
  });
  expect(credentials).not.toHaveBeenCalled();
});
