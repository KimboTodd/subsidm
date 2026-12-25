# Subsidm infrastructure

This standalone TypeScript CDK package provisions two stacks. The app does
not need this package installed to build or run.

- `SubsidmAppAccess` deploys to `us-east-2`, the pinned Nova source Region. It
  owns the Vercel OIDC role, scoped Nova streaming permissions, and daily cost
  anomaly alerts. See the [Nova runbook](../docs/runbooks/bedrock-nova.md).
- `SubsidmRulesKnowledgeBase` provisions the Managed Knowledge Base and S3
  connector, and grants the app role retrieval on this knowledge base. It
  stays in `us-east-1` because [Managed Knowledge Bases](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-regions.html)
  aren't available in Ohio. See the [rules runbook](../docs/runbooks/rules-knowledge-base.md).

## Offline checks

With Node 24 and pnpm installed, run from the repo root:

```sh
pnpm --dir infra install --frozen-lockfile
pnpm --dir infra type-check
pnpm --dir infra test
AWS_EC2_METADATA_DISABLED=true pnpm --dir infra synth
```

Synthesis doesn't look up AWS resources or require AWS credentials.
[`cdk.json`](cdk.json) context holds the non-secret deploy settings,
including the required `vercelTeamSlug` and `vercelProject`.
These can be overridden with `-c key=value`; no ARN context values are needed
for offline synth. `../.env.example` is for app runtime settings only. CDK
deployment credentials come from the AWS CLI profile.

From the repo root, `pnpm diff-infra` previews changes to
`SubsidmAppAccess`, `pnpm bootstrap-infra` bootstraps the AppAccess Region
(`us-east-2`); the rules runbook bootstraps `us-east-1`, and
`pnpm deploy-infra` deploys `SubsidmAppAccess`.

## Passage boundaries

The exporter writes one `.txt` object per bundled SRD passage, plus a sibling
`.txt.metadata.json` with `passage_id`, `title`, and `section`. It preserves
the bundled text and adds the title and heading path for search.

The current Managed KB creation guide lists “No chunking,” but AWS's Managed
KB overview lists only built-in and fixed-size chunking. This stack uses
Bedrock's default rather than relying on `NONE` before it can be verified.
One source object still represents one passage. The app adapter can request
extra results and deduplicate chunks by `passage_id` before applying its
limit; the retrieved text is never the source of a rule quote.
