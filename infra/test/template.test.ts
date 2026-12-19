import { test } from 'node:test';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { RulesKnowledgeBaseStack } from '../rules-stack';

test('synthesizes the managed KB, S3 connector and scoped runtime policy', () => {
  const stack = new RulesKnowledgeBaseStack(new App(), 'TestRules', {
    env: { region: 'us-east-1' },
  });
  const template = Template.fromStack(stack);
  const [kb] = Object.keys(template.findResources('AWS::Bedrock::KnowledgeBase'));
  const [bucket] = Object.keys(template.findResources('AWS::S3::Bucket'));

  template.hasResourceProperties('AWS::S3::Bucket', {
    BucketEncryption: {
      ServerSideEncryptionConfiguration: [
        { ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } },
      ],
    },
    PublicAccessBlockConfiguration: {
      BlockPublicAcls: true,
      BlockPublicPolicy: true,
      IgnorePublicAcls: true,
      RestrictPublicBuckets: true,
    },
  });
  template.hasResourceProperties('AWS::S3::BucketPolicy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Condition: { Bool: { 'aws:SecureTransport': 'false' } },
          Effect: 'Deny',
        }),
      ]),
    },
  });
  template.hasResourceProperties('AWS::Bedrock::KnowledgeBase', {
    KnowledgeBaseConfiguration: {
      Type: 'MANAGED',
      ManagedKnowledgeBaseConfiguration: { EmbeddingModelType: 'MANAGED' },
    },
    StorageConfiguration: Match.absent(),
  });
  template.hasResourceProperties('AWS::Bedrock::DataSource', {
    KnowledgeBaseId: { 'Fn::GetAtt': [kb, 'KnowledgeBaseId'] },
    DataSourceConfiguration: {
      Type: 'MANAGED_KNOWLEDGE_BASE_CONNECTOR',
      ManagedKnowledgeBaseConnectorConfiguration: {
        ConnectorParameters: {
          type: 'S3',
          version: '1',
          connectionConfiguration: {
            bucketName: { Ref: bucket },
            bucketOwnerAccountId: { Ref: 'AWS::AccountId' },
          },
        },
      },
    },
  });
  template.hasResourceProperties('AWS::IAM::ManagedPolicy', {
    PolicyDocument: {
      Statement: [
        {
          Action: 'bedrock:Retrieve',
          Effect: 'Allow',
          Resource: { 'Fn::GetAtt': [kb, 'KnowledgeBaseArn'] },
        },
      ],
    },
  });
  template.hasOutput('Region', { Value: 'us-east-1' });
});
