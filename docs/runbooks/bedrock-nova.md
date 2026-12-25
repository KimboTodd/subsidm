# Amazon Bedrock / Nova 2 Lite runbook

Use this runbook to qualify Nova before changing the production chat model. Vercel Preview is already configured with `AI_MODEL=mock:dm`; keep it there. This setup does not change the production model by itself.

## AWS Console

1. Select **US East (Ohio)**. In **Amazon Bedrock → Model catalog → Amazon Nova 2 Lite**, confirm the US system-defined inference profile `us.amazon.nova-2-lite-v1:0`. With an operator identity, open **Playgrounds → Chat / Text** (the console may call it **Workbench**), select **Amazon Nova 2 Lite**, and send a single synthetic text prompt. First-party Nova does not require a Marketplace subscription or provisioned throughput for this path. See [model access](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html) and the [Nova console walkthrough](https://docs.aws.amazon.com/nova/latest/nova2-userguide/getting-started-console.html).
2. Confirm the source Region and routing destinations in the [Nova 2 Lite model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html) or with [GetInferenceProfile](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_GetInferenceProfile.html) using an operator identity. From `us-east-2`, the US profile routes to `us-east-1`, `us-east-2`, and `us-west-2`. Use the full profile ID, not the base model ID `amazon.nova-2-lite-v1:0`. For another approved geography, independently verify its profile, source and destination Regions, quotas and pricing.
3. Confirm applicable organization policies permit the profile and its destination Regions. Check [regional Bedrock quotas](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html) for requests and tokens. Identify the account's default Bedrock project in the source Region and record its ARN for the runtime policy.

## Deploy app access

1. In **Vercel → Project Settings → Security → Secure Backend Access with OIDC Federation**, select **Team** [issuer mode](https://vercel.com/docs/oidc/access-other-services).
2. Review [`infra/cdk.json`](../../infra/cdk.json). Add `bedrockProjectArn` if you found the default Bedrock project. If the stack already exists, check **CloudFormation → SubsidmAppAccess → Resources** first. Leave reuse settings unchanged for resources already managed by the stack.
   - In **IAM → Identity providers**, look for the Vercel issuer (`https://oidc.vercel.com/<team>`). If it was created outside `SubsidmAppAccess`, confirm its audience is `https://vercel.com/<team>` and set `useExistingVercelOidcProvider` to `true`.
   - In **Billing → Cost Anomaly Detection → Cost monitors**, check for an **AWS services** monitor. If it was created outside `SubsidmAppAccess`, set `anomalyMonitorArn` to its ARN.
3. From the repo root, set your AWS CLI profile and preview the change on the PR branch:

```sh
export AWS_PROFILE="<PROFILE_NAME>"
pnpm diff-infra
```

4. Bootstrap Ohio once (skip if us-east-2 is already bootstrapped), then deploy from the PR branch:

```sh
pnpm bootstrap-infra
pnpm deploy-infra
```

   Bootstrapping prepares only us-east-2 in the profile's account; the rules runbook bootstraps us-east-1 if you deploy rules search.

5. In **IAM → Roles** and **IAM → Identity providers**, verify the role from the `RoleArn` output and its Vercel provider.
6. Confirm the daily subscription email and verify the subscription in **Billing → Cost Anomaly Detection**. It summarizes anomalies with at least $10 in total impact; it does not cap spend.
7. After the PR merges, copy the `RoleArn` output into Vercel's Production `AWS_ROLE_ARN`. The [Rules Knowledge Base stack](rules-knowledge-base.md) grants this role retrieval access when deployed.

## Environment variables

| Environment | Set | Credentials |
| --- | --- | --- |
| Vercel Production (after qualification) | `AI_MODEL=bedrock:us.amazon.nova-2-lite-v1:0`, `AWS_ROLE_ARN=arn:aws:iam::<ACCOUNT_ID>:role/<ROLE_NAME>` | Vercel supplies the OIDC token; do not set `VERCEL_OIDC_TOKEN` manually. |
| Vercel Preview and normal local/CI | `AI_MODEL=mock:dm` | None. |
| Optional local or other Node host (live) | Same model as Production, omit `AWS_ROLE_ARN` | AWS SDK Node credential chain: SSO via `AWS_PROFILE` or the host's workload role. If your host injects credentials, use `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN` for temporary credentials. |

The adapter uses the Vercel OIDC credential callback when `AWS_ROLE_ARN` is set and the AWS SDK Node chain otherwise. Leave `AWS_BEARER_TOKEN_BEDROCK` unset for these SigV4 flows. Keep existing sign-in and storage variables. Set Vercel variables in the intended environment only, redeploy, and confirm the function Region (prefer `cle1`, Cleveland, for a nearby US entry point).

## Opt-in 50-turn release check

Run this **only after approval for paid inference**, from the repository root on Node 24 with the dependencies installed. Use synthetic prompts only. For a local AWS SSO profile:

```bash
aws sso login --profile "<PROFILE_NAME>"
env -u AWS_ROLE_ARN AWS_PROFILE="<PROFILE_NAME>" \
  AI_MODEL=bedrock:us.amazon.nova-2-lite-v1:0 RUN_BEDROCK_LIVE_CHECK=1 \
  pnpm --silent dlx tsx@4.23.16 scripts/qualify-nova.ts > nova-qualification.json
```

On an approved Node host with a workload role, omit `AWS_PROFILE`. The command skips unless `RUN_BEDROCK_LIVE_CHECK=1`; when enabled it requires an explicit Bedrock model and resolvable AWS credentials before invoking Bedrock. Use the same suite for every candidate and preserve each JSON report separately.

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

Once the live qualification results pass the release bar, configure the explicit Bedrock model and role in Production, redeploy, and smoke-test the deployment. Verify sign-in, save a rendered card, reload both the chat transcript and saved card, and confirm no invalid card renders. Record the smoke results and deployment timings alongside the qualification report. If the deployment check fails, pause or revert the deployment configuration. Only after a successful cutover should a separate cleanup PR remove the OpenAI registry entry and provider options, the direct dependency, and the obsolete key configuration. Then unset `OPENAI_API_KEY` and verify both explicit Nova and the no-key mock workflow. Keep a known-good deployment for rollback.
