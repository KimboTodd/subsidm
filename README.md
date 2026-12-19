# Subsidm

Subsidm is an in-character homunculus that helps a tabletop Dungeon Master during prep and play. It generates characters, places, names and rules answers on demand, so the table spends its time playing.

- [Vision](docs/vision.md): why Subsidm exists and who it's for.
- [Feature plan](plan/features.md): what's being built and its status.

## Running locally

Requires Node 24 or newer and pnpm (through Corepack).

```bash
corepack enable
pnpm install
AI_MODEL=mock:dm pnpm dev
```

Open http://localhost:3000. `AI_MODEL=mock:dm` streams canned replies, so no API key is needed and no tokens are spent.

To use a real model, sign in, or store data on a server, copy `.env.example` to `.env` and fill in the values it lists:

| Variable | Purpose |
|---|---|
| `AI_MODEL` | Which model to use, as `provider:model` (default `openai:gpt-5-mini`; `mock:dm` for testing) |
| `OPENAI_API_KEY` | Key for the OpenAI provider |
| `AWS_REGION` | Source Region for the Bedrock runtime, e.g. `us-east-1` |
| `AWS_ROLE_ARN` | IAM role for Vercel OIDC; leave unset on Node hosts using the AWS SDK credential chain |
| `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | GitHub sign-in |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server storage. Without them the server keeps data in memory. |

### Amazon Bedrock

To use Nova 2 Lite via the US geographic inference profile, set
`AI_MODEL=bedrock:us.amazon.nova-2-lite-v1:0` and `AWS_REGION=us-east-1`.
Use Vercel OIDC with `AWS_ROLE_ARN` on an approved deployment, or the AWS SDK
Node credential chain locally (for example, an AWS SSO profile). Keep ordinary
Vercel Preview deployments on `AI_MODEL=mock:dm`.

See the [Nova deployment and qualification runbook](docs/bedrock-nova-runbook.md)
for account setup, IAM permissions, and the opt-in 50-turn release check.

## Checks

```bash
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

Run the offline SRD retrieval eval with
`RULES_EVAL_VERBOSE=1 pnpm test lib/rules/heldout-eval.test.ts`. It reports
MiniSearch top-1 and top-3 hit rates separately for DM questions and paired,
handwritten examples of `lookup_rule` queries. These are retrieval measurements,
not a test of a live model's choice of query or a CI accuracy gate.

## Credits

Started from the [Next.js AI Chatbot](https://github.com/vercel-labs/ai-chatbot) template.
