# Chat model on Amazon Bedrock

OpenAI remains the Production default until cutover.

## Decisions

- **Model:** Use Nova 2 Lite with reasoning off for chat and cards. Test Nova Micro and Nova Lite against the same release bar before changing models; do not add routing or a separate prep model for this migration.
- **Region and profile:** Pin Bedrock to `us-east-2` and use the `us.amazon.nova-2-lite-v1:0` profile for the agreed US geographic route. The source Region does not follow the Vercel function's execution Region. Everything else Subsidm deploys to AWS is also in `us-east-2`, except the optional rules Knowledge Base, which is in `us-east-1` because managed Knowledge Bases aren't offered in `us-east-2` (see [rules](rules.md)).
- **Authentication:** Use a production-only Vercel OIDC role; keep Preview on `mock:dm` so previews need no AWS credentials.
- **Spend:** Use Standard on-demand pricing. The [app access stack](../runbooks/bedrock-nova.md#deploy-app-access) sets a daily anomaly email because it reports spend but does not cap it.

## Model recommendation

Use **Nova 2 Lite** for card generation and ordinary chat. Measure tool choice, nested card fields, the homunculus's voice and end-to-end latency in the release check; the model card does not guarantee those outcomes.

| Candidate | US geographic profile | Context / max output | Standard USD / 1M input, output |
| --- | --- | --- | --- |
| [Nova 2 Lite](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html) | `us.amazon.nova-2-lite-v1:0` | 1M / 64K | $0.33 / $2.75 |

Rates checked in December 2026 use Standard on-demand US geographic pricing, per [Bedrock pricing](https://aws.amazon.com/bedrock/pricing/) and the [N. Virginia price list](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json).

## How it works

- `getChatModel()` selects a provider from the registry in `lib/ai/model.ts`. When `AWS_ROLE_ARN` is set, Bedrock uses Vercel OIDC credentials; otherwise it uses the AWS SDK credential chain. The `mock:dm` provider needs no AWS credentials.
- `app/api/chat/route.ts` stays provider-neutral and runs the existing card tools and tool-result round trip, with `stepCountIs(3)`.
- AI SDK tool schemas and Zod validation are the source of truth. Invalid tool input does not become a card.
