# Amazon Bedrock / Nova 2 Lite runbook

Use this runbook to qualify Nova before changing the production chat model. Vercel Preview is already configured with `AI_MODEL=mock:dm`; keep it there. This setup does not change the production model by itself.

## Decide before provisioning

1. **Model and release bar:** Nova 2 Lite with reasoning off (the model default) and the release bar below are approved. Compare a cheaper model only against the same bar.
2. **Region and profile:** Use Bedrock `us-east-1` and the US geographic profile `us.amazon.nova-2-lite-v1:0`. Revisit the choice at cutover if needed.
3. **Authentication and testing:** Use a production-only Vercel OIDC role. Keep Preview on `mock:dm`, as already configured. No separate smoke project for now.
4. **Spend monitoring:** Use Standard on-demand pricing and set up [AWS Cost Anomaly Detection](#spend-monitoring) before production cutover. Use an AWS services monitor and a daily email summary to `kimtoddsemail@gmail.com` for anomalies with at least $10 in total cost impact. The owner can change the $10 default.

## AWS Console

1. Select **US East (N. Virginia)**. In **Amazon Bedrock → Model catalog → Amazon Nova 2 Lite**, confirm the US system-defined inference profile `us.amazon.nova-2-lite-v1:0`. With an operator identity, open **Playgrounds → Chat / Text → Select model → Amazon → Nova 2 Lite** and send a single synthetic text prompt. First-party Nova does not require a Marketplace subscription or provisioned throughput for this path. See [model access](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html) and the [Nova console walkthrough](https://docs.aws.amazon.com/nova/latest/nova2-userguide/getting-started-console.html).
2. Confirm the source Region and routing destinations in the [Nova 2 Lite model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html) or with [GetInferenceProfile](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_GetInferenceProfile.html) using an operator identity. From `us-east-1`, the US profile routes to `us-east-1`, `us-east-2`, and `us-west-2`. Use the full profile ID, not the base model ID `amazon.nova-2-lite-v1:0`. For another approved geography, independently verify its profile, source and destination Regions, quotas and pricing.
3. Confirm applicable organization policies permit the profile and its destination Regions. Check [regional Bedrock quotas](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html) for requests and tokens. Identify the account's default Bedrock project in the source Region and record its ARN for the runtime policy.

## Vercel OIDC setup

In **Vercel → Project Settings → Security → Secure Backend Access with OIDC Federation**, select **Team** issuer mode. In **AWS IAM → Identity providers → Add provider → OpenID Connect**, register:

- URL: `https://oidc.vercel.com/<TEAM_SLUG>`
- Audience: `https://vercel.com/<TEAM_SLUG>`

Create the IAM role with this trust policy. Substitute the AWS account ID and actual Vercel team and project names. Exact audience and subject checks bind the role to that project's Production deployment environment.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/oidc.vercel.com/<TEAM_SLUG>"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "oidc.vercel.com/<TEAM_SLUG>:aud": "https://vercel.com/<TEAM_SLUG>",
          "oidc.vercel.com/<TEAM_SLUG>:sub": "owner:<TEAM_SLUG>:project:<PROJECT_NAME>:environment:production"
        }
      }
    }
  ]
}
```

See [Vercel's AWS federation guide](https://vercel.com/docs/oidc/aws) and [issuer settings](https://vercel.com/docs/oidc/access-other-services).

## Bedrock permissions

Production uses one Vercel OIDC role for chat and semantic rules search. Attach the rules stack's managed policy, identified by its `AppRetrievePolicyArn` output, to the same role. It grants `bedrock:Retrieve` on the rules Knowledge Base.

Attach this runtime policy to the role, substituting the account ID and the resource ID from the **actual default project ARN** in `us-east-1`. Confirm the inference-profile ARN and model ARNs from the selected profile before applying it. The app uses `bedrock:InvokeModelWithResponseStream`; add `bedrock:InvokeModel` to both statements only if the same role needs non-streaming inference. Keep console and profile discovery permissions on the operator identity.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "InvokeSelectedProfileAndDefaultProject",
      "Effect": "Allow",
      "Action": "bedrock:InvokeModelWithResponseStream",
      "Resource": [
        "arn:aws:bedrock:us-east-1:<ACCOUNT_ID>:inference-profile/us.amazon.nova-2-lite-v1:0",
        "arn:aws:bedrock:us-east-1:<ACCOUNT_ID>:project/<DEFAULT_PROJECT_ID>"
      ]
    },
    {
      "Sid": "InvokeNovaOnlyThroughSelectedProfile",
      "Effect": "Allow",
      "Action": "bedrock:InvokeModelWithResponseStream",
      "Resource": [
        "arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-2-lite-v1:0",
        "arn:aws:bedrock:us-east-2::foundation-model/amazon.nova-2-lite-v1:0",
        "arn:aws:bedrock:us-west-2::foundation-model/amazon.nova-2-lite-v1:0"
      ],
      "Condition": {
        "StringEquals": {
          "bedrock:InferenceProfileArn": "arn:aws:bedrock:us-east-1:<ACCOUNT_ID>:inference-profile/us.amazon.nova-2-lite-v1:0"
        }
      }
    }
  ]
}
```

The [geographic inference IAM guidance](https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html) explains why the foundation-model resource entries are scoped to the profile. The [ConverseStream API](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ConverseStream.html) requires permission on the inference target and on the default project when no project is specified.

## Environment variables

| Environment | Set | Credentials |
| --- | --- | --- |
| Vercel Production (after qualification) | `AI_MODEL=bedrock:us.amazon.nova-2-lite-v1:0`, `AWS_REGION=us-east-1`, `AWS_ROLE_ARN=arn:aws:iam::<ACCOUNT_ID>:role/<ROLE_NAME>` | Vercel supplies the OIDC token; do not set `VERCEL_OIDC_TOKEN` manually. |
| Vercel Preview and normal local/CI | `AI_MODEL=mock:dm` | None. |
| Optional local or other Node host (live) | Same model and Region as Production, omit `AWS_ROLE_ARN` | AWS SDK Node credential chain: SSO via `AWS_PROFILE` or the host's workload role. If your host injects credentials, use `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN` for temporary credentials. |

The adapter uses the Vercel OIDC credential callback when `AWS_ROLE_ARN` is set and the AWS SDK Node chain otherwise. Leave `AWS_BEARER_TOKEN_BEDROCK` unset for these SigV4 flows. Keep existing sign-in and storage variables. Set Vercel variables in the intended environment only, redeploy, and confirm the function Region (prefer `iad1` for a nearby US entry point).

## Spend monitoring

With a billing operator identity, create an AWS services monitor and attach a daily alert subscription. If the account already has an AWS services monitor, use its ARN for `MONITOR_ARN` instead of creating another monitor.

```bash
MONITOR_ARN=$(aws ce create-anomaly-monitor \
  --anomaly-monitor '{"MonitorName":"AWS services spend","MonitorType":"DIMENSIONAL","MonitorDimension":"SERVICE"}' \
  --query MonitorArn --output text) &&
aws ce create-anomaly-subscription --anomaly-subscription "{
  \"SubscriptionName\": \"AWS services daily anomalies\",
  \"MonitorArnList\": [\"$MONITOR_ARN\"],
  \"Subscribers\": [{\"Type\": \"EMAIL\", \"Address\": \"kimtoddsemail@gmail.com\"}],
  \"Frequency\": \"DAILY\",
  \"ThresholdExpression\": {
    \"Dimensions\": {
      \"Key\": \"ANOMALY_TOTAL_IMPACT_ABSOLUTE\",
      \"MatchOptions\": [\"GREATER_THAN_OR_EQUAL\"],
      \"Values\": [\"10\"]
    }
  }
}"
```

Verify the monitor and subscription in **Billing and Cost Management → Cost Anomaly Detection**. The [AWS subscription API docs](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_AnomalySubscription.html) specify direct email subscribers for `DAILY` and `WEEKLY`, and an SNS topic for `IMMEDIATE`. The threshold is the anomaly's total cost impact; `DAILY` controls when qualifying anomalies are summarized, not the period over which impact is measured. Cost Anomaly Detection reports spend and does not cap it.

## Opt-in 50-turn release check

Run this **only after approval for paid inference**, from the repository root on Node 24 with the dependencies installed. Use synthetic prompts only. For a local AWS SSO profile:

```bash
aws sso login --profile "<PROFILE_NAME>"
env -u AWS_ROLE_ARN AWS_PROFILE="<PROFILE_NAME>" AWS_REGION=us-east-1 \
  AI_MODEL=bedrock:us.amazon.nova-2-lite-v1:0 RUN_BEDROCK_LIVE_CHECK=1 \
  pnpm --silent dlx tsx@4.23.16 scripts/qualify-nova.ts > nova-qualification.json
```

On an approved Node host with a workload role, omit `AWS_PROFILE`. The command skips unless `RUN_BEDROCK_LIVE_CHECK=1`; when enabled it requires an explicit Bedrock model, a Region, and resolvable AWS credentials before invoking Bedrock. Use the same suite for every candidate and preserve each JSON report separately.

The report contains 40 card turns (eight per kind), ten text-only turns, the first tool chosen, per-call argument validity, time to first schema-valid card and completed final reply, token totals for all steps, invalid outputs, and the model's final text. The first turn in the fresh Node process is tagged cold and reported separately; the remaining sequential turns are tagged warm. This measures the app adapter on the chosen host, not a Vercel cold start or persistence. Record deployment timings during the Production smoke check and note cold starts separately from warm requests.

Review the report before proceeding:

| Metric | Approved bar |
| --- | --- |
| Correct schema-valid card on the first tool attempt | At least 38 of 40 card turns (95%) |
| Text-only turns make no tool calls and return a reply | 10 of 10 |
| Invalid card outputs | 0 |
| Warm p95 time to first schema-valid card | At most 5 seconds |
| Warm p95 time to final reply | At most 8 seconds |

The command exits nonzero for an unmet automated bar, a stream error, or a missing final reply. Review the replies for the homunculus voice and absence of repeated card content. Record those observations alongside the automated report; a passing report is not a production readiness decision by itself.

## Production cutover

Once the owner accepts the live qualification results, configure the explicit Bedrock model and role in Production, redeploy, and smoke-test the deployment. Verify sign-in, save a rendered card, reload both the chat transcript and saved card, and confirm no invalid card renders. Record the smoke results and deployment timings alongside the qualification report. If the deployment check fails, pause or revert the deployment configuration. Only after a successful cutover should a separate cleanup PR remove the OpenAI registry entry and provider options, the direct dependency, and the obsolete key configuration. Then unset `OPENAI_API_KEY` and verify both explicit Nova and the no-key mock workflow. Keep a known-good deployment for rollback.
