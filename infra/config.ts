import type { App } from 'aws-cdk-lib';

import { AWS_REGION } from '../lib/aws';

export interface AppAccessConfig {
  readonly region: string;
  readonly vercelTeamSlug: string;
  readonly vercelProject: string;
  readonly alertEmail: string;
  readonly useExistingVercelOidcProvider: boolean;
  readonly bedrockProjectArn?: string;
  readonly anomalyMonitorArn?: string;
}

export function loadConfig(app: App): AppAccessConfig {
  function context(key: string): unknown {
    return app.node.tryGetContext(key);
  }

  function requiredString(key: string): string {
    const value = context(key);
    if (value === undefined || (typeof value === 'string' && !value.trim())) {
      throw new Error(`Missing required CDK context "${key}". Set it in infra/cdk.json or pass -c ${key}=<value>.`);
    }
    if (typeof value !== 'string') {
      throw new Error(`Invalid CDK context "${key}": expected a string.`);
    }
    return value.trim();
  }

  function optionalArn(key: string, pattern: RegExp, kind: string): string | undefined {
    if (context(key) === undefined) return undefined;
    const value = requiredString(key);
    if (!pattern.test(value)) {
      throw new Error(`Invalid CDK context "${key}": expected a ${kind} ARN.`);
    }
    return value;
  }

  const useExistingProvider = context('useExistingVercelOidcProvider');
  if (typeof useExistingProvider !== 'boolean' && useExistingProvider !== 'true' && useExistingProvider !== 'false') {
    throw new Error('Invalid CDK context "useExistingVercelOidcProvider": expected true or false.');
  }

  return {
    region: AWS_REGION,
    vercelTeamSlug: requiredString('vercelTeamSlug'),
    vercelProject: requiredString('vercelProject'),
    alertEmail: requiredString('alertEmail'),
    useExistingVercelOidcProvider: useExistingProvider === true || useExistingProvider === 'true',
    bedrockProjectArn: optionalArn('bedrockProjectArn', /^arn:[\w-]+:bedrock:[\w-]+:\d{12}:project\/[^/\s]+$/, 'Bedrock project'),
    anomalyMonitorArn: optionalArn('anomalyMonitorArn', /^arn:[\w-]+:ce::\d{12}:anomalymonitor\/[^/\s]+$/, 'Cost Anomaly monitor'),
  };
}
