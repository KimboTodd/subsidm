import { ArnFormat, CfnOutput, Duration, Names, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { CfnAnomalyMonitor, CfnAnomalySubscription } from 'aws-cdk-lib/aws-ce';
import {
  OidcProviderNative,
  PolicyDocument,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
} from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

import type { AppAccessConfig } from './config';

const NOVA_MODEL = 'amazon.nova-2-lite-v1:0';
const NOVA_DESTINATION_REGIONS = ['us-east-1', 'us-east-2', 'us-west-2'];
const INVOKE_STREAM = 'bedrock:InvokeModelWithResponseStream';

export interface AppAccessStackProps extends StackProps, Omit<AppAccessConfig, 'region'> {}

export class AppAccessStack extends Stack {
  readonly appRole: Role;

  constructor(scope: Construct, id: string, props: AppAccessStackProps) {
    super(scope, id, props);

    const issuerHostPath = `oidc.vercel.com/${props.vercelTeamSlug}`;
    const audience = `https://vercel.com/${props.vercelTeamSlug}`;
    const provider = props.useExistingVercelOidcProvider
      ? OidcProviderNative.fromOidcProviderArn(this, 'VercelOidc', this.formatArn({
          service: 'iam',
          region: '',
          resource: 'oidc-provider',
          resourceName: issuerHostPath,
          arnFormat: ArnFormat.SLASH_RESOURCE_NAME,
        }))
      : new OidcProviderNative(this, 'VercelOidc', {
          url: `https://${issuerHostPath}`,
          clientIds: [audience],
          removalPolicy: RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE,
        });

    const profileArn = this.formatArn({
      service: 'bedrock',
      resource: 'inference-profile',
      resourceName: `us.${NOVA_MODEL}`,
      arnFormat: ArnFormat.SLASH_RESOURCE_NAME,
    });
    const profileResources = [profileArn];
    if (props.bedrockProjectArn) profileResources.push(props.bedrockProjectArn);

    this.appRole = new Role(this, 'VercelAppRole', {
      // IAM is global; the Rules stack attaches its policy by name across Regions.
      roleName: Names.uniqueResourceName(this, { maxLength: 64, allowedSpecialCharacters: '-' }),
      assumedBy: new WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          [`${issuerHostPath}:aud`]: audience,
          [`${issuerHostPath}:sub`]: `owner:${props.vercelTeamSlug}:project:${props.vercelProject}:environment:production`,
        },
      }),
      maxSessionDuration: Duration.hours(1),
      inlinePolicies: {
        NovaInvoke: new PolicyDocument({
          statements: [
            new PolicyStatement({
              sid: 'InvokeSelectedProfileAndDefaultProject',
              actions: [INVOKE_STREAM],
              resources: profileResources,
            }),
            new PolicyStatement({
              sid: 'InvokeNovaOnlyThroughSelectedProfile',
              actions: [INVOKE_STREAM],
              resources: NOVA_DESTINATION_REGIONS.map(region =>
                this.formatArn({
                  service: 'bedrock',
                  region,
                  account: '',
                  resource: 'foundation-model',
                  resourceName: NOVA_MODEL,
                  arnFormat: ArnFormat.SLASH_RESOURCE_NAME,
                }),
              ),
              conditions: { StringEquals: { 'bedrock:InferenceProfileArn': profileArn } },
            }),
          ],
        }),
      },
    });

    let monitorArn = props.anomalyMonitorArn;
    if (!monitorArn) {
      const monitor = new CfnAnomalyMonitor(this, 'SpendMonitor', {
        monitorName: 'AWS services spend',
        monitorType: 'DIMENSIONAL',
        monitorDimension: 'SERVICE',
      });
      monitor.applyRemovalPolicy(RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE);
      monitorArn = monitor.attrMonitorArn;
    }
    new CfnAnomalySubscription(this, 'DailySpendAlerts', {
      subscriptionName: 'AWS services daily anomalies',
      monitorArnList: [monitorArn],
      frequency: 'DAILY',
      subscribers: [{ type: 'EMAIL', address: props.alertEmail }],
      thresholdExpression: JSON.stringify({
        Dimensions: {
          Key: 'ANOMALY_TOTAL_IMPACT_ABSOLUTE',
          MatchOptions: ['GREATER_THAN_OR_EQUAL'],
          Values: ['10'],
        },
      }),
    });

    new CfnOutput(this, 'RoleArn', { value: this.appRole.roleArn });
    new CfnOutput(this, 'Region', { value: this.region });
  }
}
