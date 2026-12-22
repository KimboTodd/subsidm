import { ArnFormat, CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import { CfnDataSource, CfnKnowledgeBase } from 'aws-cdk-lib/aws-bedrock';
import {
  type IRole,
  ManagedPolicy,
  PolicyDocument,
  PolicyStatement,
  Role,
  ServicePrincipal,
} from 'aws-cdk-lib/aws-iam';
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

export interface RulesKnowledgeBaseStackProps extends StackProps {
  readonly appRole?: IRole;
}

export class RulesKnowledgeBaseStack extends Stack {
  constructor(scope: Construct, id: string, props?: RulesKnowledgeBaseStackProps) {
    super(scope, id, props);

    const bucket = new Bucket(this, 'CorpusBucket', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
    });

    const serviceRole = new Role(this, 'KnowledgeBaseServiceRole', {
      assumedBy: new ServicePrincipal('bedrock.amazonaws.com', {
        conditions: {
          StringEquals: { 'aws:SourceAccount': this.account },
          ArnLike: {
            'aws:SourceArn': this.formatArn({
              service: 'bedrock',
              resource: 'knowledge-base',
              resourceName: '*',
              arnFormat: ArnFormat.SLASH_RESOURCE_NAME,
            }),
          },
        },
      }),
      inlinePolicies: {
        ReadCorpus: new PolicyDocument({
          statements: [
            new PolicyStatement({
              actions: ['s3:ListBucket'],
              resources: [bucket.bucketArn],
              conditions: {
                StringEquals: { 'aws:ResourceAccount': this.account },
              },
            }),
            new PolicyStatement({
              actions: ['s3:GetObject'],
              resources: [bucket.arnForObjects('*')],
              conditions: {
                StringEquals: { 'aws:ResourceAccount': this.account },
              },
            }),
          ],
        }),
      },
    });

    const knowledgeBase = new CfnKnowledgeBase(this, 'KnowledgeBase', {
      name: 'subsidm-srd',
      roleArn: serviceRole.roleArn,
      knowledgeBaseConfiguration: {
        type: 'MANAGED',
        managedKnowledgeBaseConfiguration: { embeddingModelType: 'MANAGED' },
      },
    });

    const dataSource = new CfnDataSource(this, 'CorpusDataSource', {
      name: 'srd-5-2-1',
      knowledgeBaseId: knowledgeBase.attrKnowledgeBaseId,
      dataDeletionPolicy: 'DELETE',
      dataSourceConfiguration: {
        type: 'MANAGED_KNOWLEDGE_BASE_CONNECTOR',
        managedKnowledgeBaseConnectorConfiguration: {
          connectorParameters: {
            type: 'S3',
            version: '1',
            connectionConfiguration: {
              bucketName: bucket.bucketName,
              bucketOwnerAccountId: this.account,
            },
          },
        },
      },
    });

    const runtimePolicy = new ManagedPolicy(this, 'AppRetrievePolicy', {
      roles: props?.appRole ? [props.appRole] : undefined,
      statements: [
        new PolicyStatement({
          actions: ['bedrock:Retrieve'],
          resources: [knowledgeBase.attrKnowledgeBaseArn],
        }),
      ],
    });

    new CfnOutput(this, 'KnowledgeBaseId', {
      value: knowledgeBase.attrKnowledgeBaseId,
    });
    new CfnOutput(this, 'DataSourceId', { value: dataSource.attrDataSourceId });
    new CfnOutput(this, 'CorpusBucketName', { value: bucket.bucketName });
    new CfnOutput(this, 'Region', { value: this.region });
    new CfnOutput(this, 'AppRetrievePolicyArn', {
      value: runtimePolicy.managedPolicyArn,
    });
  }
}
