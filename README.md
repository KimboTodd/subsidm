# Subsidm

Subsidm is an in-character homunculus that helps a tabletop Dungeon Master during prep and play. It generates characters, places, names and rules answers on demand, so the table spends its time playing.

- [Vision](docs/vision.md): why Subsidm exists and who it's for.
- [Feature plan](plan/features.md): what's being built and its status.
- [Architecture](docs/architecture/): how shipped areas fit together.
- [Contributing](CONTRIBUTING.md): where each kind of information belongs.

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
| `RULES_BEDROCK_KNOWLEDGE_BASE_ID`, `RULES_BEDROCK_REGION` | Both are required for Bedrock rules search in signed-in chat outside mock mode and unit tests. Otherwise, chat uses bundled keyword search. See the [rules Knowledge Base runbook](docs/runbooks/rules-knowledge-base.md). |
| `AUTH_SECRET` | Auth.js session secret. [Generate a random secret](https://generate-secret.vercel.app/32). |
| `NEXTAUTH_SECRET` | Legacy fallback used when `AUTH_SECRET` is unset or empty. |
| `NEXTAUTH_URL` | Auth.js base URL for local development only, e.g. `http://localhost:3000`. |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Client ID and secret of the Google OAuth client used for sign-in. [Setup](docs/runbooks/google-sign-in.md). |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | [Upstash Redis](https://upstash.com/docs/redis/overall/getstarted) REST credentials for server storage. If the effective URL or token is missing, the server uses in-memory storage. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Legacy Redis names still read when the corresponding `UPSTASH_REDIS_REST_*` variable is unset. |

Bedrock setup, qualification and cutover: [Nova runbook](docs/runbooks/bedrock-nova.md); rules Knowledge Base: [runbook](docs/runbooks/rules-knowledge-base.md); Google sign-in: [runbook](docs/runbooks/google-sign-in.md).

## Checks

```bash
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

Offline SRD retrieval eval: `RULES_EVAL_VERBOSE=1 pnpm test lib/rules/heldout-eval.test.ts` reports MiniSearch hit rates for DM questions and paired `lookup_rule` queries, not live model query choice or a CI accuracy gate.

Live Bedrock checks are opt-in, incur AWS charges, and require AWS credentials:

- `RUN_BEDROCK_LIVE_CHECK=1` enables the [Nova qualification run](docs/runbooks/bedrock-nova.md#opt-in-50-turn-release-check).
- `RULES_BEDROCK_LIVE_EVAL=1 pnpm test lib/rules/bedrock.live.test.ts` enables the [rules live comparison](docs/runbooks/rules-knowledge-base.md#live-comparison) with the configured Knowledge Base and the AWS SDK credential chain.

## Credits

Started from the [Next.js AI Chatbot](https://github.com/vercel-labs/ai-chatbot) template.

SRD 5.2.1 material: see [NOTICE](data/srd-5.2.1/NOTICE.md).
