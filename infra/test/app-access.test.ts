import { test } from 'node:test';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { AppAccessStack, type AppAccessStackProps } from '../app-access-stack';

const account = '123456789012';
const region = 'us-east-2';
const issuer = 'oidc.vercel.com/example';
const audience = 'https://vercel.com/example';
const email = 'alerts@example.com';
const profile = partitionArn(`:bedrock:${region}:${account}:inference-profile/us.amazon.nova-2-lite-v1:0`);
const bedrockProjectArn = `arn:aws:bedrock:${region}:${account}:project/project-id`;

function partitionArn(suffix: string) {
  return { 'Fn::Join': ['', ['arn:', { Ref: 'AWS::Partition' }, suffix]] };
}

function synth(overrides: Partial<AppAccessStackProps> = {}) {
  return Template.fromStack(new AppAccessStack(new App(), 'TestAppAccess', {
    env: { account, region },
    vercelTeamSlug: 'example',
    vercelProject: 'subsidm',
    alertEmail: email,
    useExistingVercelOidcProvider: false,
    ...overrides,
  }));
}

function expectTrust(template: Template, provider: ReturnType<typeof partitionArn> | { Ref: string }) {
  template.hasResourceProperties('AWS::IAM::Role', {
    MaxSessionDuration: 3600,
    AssumeRolePolicyDocument: Match.objectEquals({
      Version: '2012-10-17',
      Statement: [{
        Effect: 'Allow',
        Principal: { Federated: provider },
        Action: 'sts:AssumeRoleWithWebIdentity',
        Condition: {
          StringEquals: {
            [`${issuer}:aud`]: audience,
            [`${issuer}:sub`]: 'owner:example:project:subsidm:environment:production',
          },
        },
      }],
    }),
  });
}

function expectInvokePolicy(template: Template, profileResources: typeof profile | [typeof profile, string]) {
  template.hasResourceProperties('AWS::IAM::Role', {
    Policies: [{
      PolicyName: 'NovaInvoke',
      PolicyDocument: Match.objectEquals({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'InvokeSelectedProfileAndDefaultProject',
            Effect: 'Allow',
            Action: 'bedrock:InvokeModelWithResponseStream',
            Resource: profileResources,
          },
          {
            Sid: 'InvokeNovaOnlyThroughSelectedProfile',
            Effect: 'Allow',
            Action: 'bedrock:InvokeModelWithResponseStream',
            Resource: [
              partitionArn(':bedrock:us-east-1::foundation-model/amazon.nova-2-lite-v1:0'),
              partitionArn(':bedrock:us-east-2::foundation-model/amazon.nova-2-lite-v1:0'),
              partitionArn(':bedrock:us-west-2::foundation-model/amazon.nova-2-lite-v1:0'),
            ],
            Condition: { StringEquals: { 'bedrock:InferenceProfileArn': profile } },
          },
        ],
      }),
    }],
  });
}

function expectSubscription(template: Template, monitor: string | { 'Fn::GetAtt': string[] }) {
  template.hasResourceProperties('AWS::CE::AnomalySubscription', {
    Frequency: 'DAILY',
    MonitorArnList: [monitor],
    Subscribers: [{ Type: 'EMAIL', Address: email }],
    ThresholdExpression: Match.serializedJson({
      Dimensions: {
        Key: 'ANOMALY_TOTAL_IMPACT_ABSOLUTE',
        MatchOptions: ['GREATER_THAN_OR_EQUAL'],
        Values: ['10'],
      },
    }),
    Threshold: Match.absent(),
  });
}

test('creates a native OIDC provider and a Production-only role', () => {
  const template = synth();
  const provider = template.getResourceId('AWS::IAM::OIDCProvider', {
    Properties: { Url: `https://${issuer}`, ClientIdList: [audience] },
    DeletionPolicy: 'RetainExceptOnCreate',
    UpdateReplacePolicy: 'Retain',
  });
  expectTrust(template, { Ref: provider });
  expectInvokePolicy(template, profile);
  const role = template.getResourceId('AWS::IAM::Role');
  template.hasOutput('RoleArn', { Value: { 'Fn::GetAtt': [role, 'Arn'] } });
  template.hasOutput('Region', { Value: region });
});

test('reuses an existing provider and grants access to the supplied Bedrock project', () => {
  const providerArn = partitionArn(`:iam::${account}:oidc-provider/${issuer}`);
  const template = synth({ useExistingVercelOidcProvider: true, bedrockProjectArn });
  template.resourceCountIs('AWS::IAM::OIDCProvider', 0);
  expectTrust(template, providerArn);
  expectInvokePolicy(template, [profile, bedrockProjectArn]);
});

test('creates an AWS services monitor and daily email subscription', () => {
  const template = synth();
  const monitor = template.getResourceId('AWS::CE::AnomalyMonitor', {
    Properties: { MonitorType: 'DIMENSIONAL', MonitorDimension: 'SERVICE' },
    DeletionPolicy: 'RetainExceptOnCreate',
    UpdateReplacePolicy: 'Retain',
  });
  expectSubscription(template, { 'Fn::GetAtt': [monitor, 'MonitorArn'] });
});

test('subscribes to an existing monitor without creating another one', () => {
  const anomalyMonitorArn = `arn:aws:ce::${account}:anomalymonitor/monitor-id`;
  const template = synth({ anomalyMonitorArn });
  template.resourceCountIs('AWS::CE::AnomalyMonitor', 0);
  expectSubscription(template, anomalyMonitorArn);
});
