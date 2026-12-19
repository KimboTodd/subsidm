import { BedrockAgentRuntimeClient } from '@aws-sdk/client-bedrock-agent-runtime';
import { awsCredentialsProvider } from '@vercel/oidc-aws-credentials-provider';
import { expect, it, vi } from 'vitest';

import { createRulesSource } from './index';

vi.mock('@aws-sdk/client-bedrock-agent-runtime', () => ({
  BedrockAgentRuntimeClient: vi.fn(class {}),
}));
vi.mock('@vercel/oidc-aws-credentials-provider', () => ({
  awsCredentialsProvider: vi.fn(),
}));

it('passes the Vercel OIDC provider to the Bedrock client when a role is set', () => {
  const roleArn = 'arn:aws:iam::123456789012:role/vercel';
  const credentials = vi.fn();
  vi.mocked(awsCredentialsProvider).mockReturnValue(credentials);

  createRulesSource({
    RULES_BEDROCK_KNOWLEDGE_BASE_ID: 'ABCDEFGHIJ',
    RULES_BEDROCK_REGION: 'us-east-1',
    AWS_ROLE_ARN: roleArn,
  });

  expect(awsCredentialsProvider).toHaveBeenCalledWith({ roleArn });
  expect(BedrockAgentRuntimeClient).toHaveBeenCalledWith({
    region: 'us-east-1',
    maxAttempts: 1,
    credentials,
  });
  expect(credentials).not.toHaveBeenCalled();
});
