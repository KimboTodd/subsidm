# Move chat generation to Amazon Nova on Bedrock

Status: Code shipped in [#39](https://github.com/KimboTodd/subsidm/pull/39) and [#47](https://github.com/KimboTodd/subsidm/pull/47) ([#40](https://github.com/KimboTodd/subsidm/pull/40) and [#43](https://github.com/KimboTodd/subsidm/pull/43) landed via [#47](https://github.com/KimboTodd/subsidm/pull/47)). Production is still on OpenAI.

## Settled decisions

1. **Model:** Use Nova 2 Lite with reasoning off for chat and cards. Test any cheaper model against the same release bar.
2. **Region and profile:** Use Bedrock `us-east-1` and the US geographic profile `us.amazon.nova-2-lite-v1:0`. Revisit at cutover if needed.
3. **Authentication:** Use a production-only Vercel OIDC role. Preview stays on `mock:dm`; no separate smoke project.
4. **Spend:** Start on Standard on-demand pricing. Before cutover, configure a daily AWS services anomaly email to `kimtoddsemail@gmail.com` for anomalies with at least $10 in total cost impact. The owner can change this default. This reports spend; it does not cap it. See the [runbook](../docs/bedrock-nova-runbook.md#spend-monitoring).

## Model recommendation

Use **Nova 2 Lite** for both card generation and ordinary chat. Measure tool choice, nested card fields, the homunculus's voice and end-to-end latency in the release check; the model card does not guarantee those outcomes. Do not add model routing or a separate prep model for this migration.

| Candidate | US geographic profile | Context / max output | Standard USD / 1M input, output |
| --- | --- | --- | --- |
| [Nova 2 Lite](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html) | `us.amazon.nova-2-lite-v1:0` | 1M / 64K | $0.33 / $2.75 |

Nova Micro and Nova Lite are cheaper fallbacks to test against the same bar.

Rates checked in December 2026 use Standard on-demand US geographic pricing, per [Bedrock pricing](https://aws.amazon.com/bedrock/pricing/) and the [N. Virginia price list](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json).

## What was built

- `lib/ai/model.ts` registers the AI SDK Bedrock provider behind `getChatModel`. It uses Vercel OIDC when `AWS_ROLE_ARN` is set and the AWS SDK credential chain otherwise; `mock:dm` needs no AWS setup.
- `app/api/chat/route.ts` stays provider-neutral and keeps the existing card tools and tool-result round trip. It allows up to three steps with `stepCountIs(3)`.
- AI SDK tool schemas and Zod validation remain the source of truth. Invalid tool input does not become a card.

## Owner setup

For owner setup, including the environment table, Vercel OIDC, profile routing and function Region, see the [Nova runbook](../docs/bedrock-nova-runbook.md).

## Remaining steps, in order

1. Owner completes AWS setup in the [runbook](../docs/bedrock-nova-runbook.md).
2. After approval for paid inference, run the 50-turn qualification with synthetic prompts against the release bar below.
3. Cut over Production and run a manual smoke test: sign in, save a rendered card, reload chat and saved cards, and confirm no invalid card renders. If checks fail, pause or revert the configuration and keep a known-good deployment for rollback.
4. After a successful cutover, open a cleanup PR to remove the `openai` registry entry, `@ai-sdk/openai`, `OPENAI_API_KEY` documentation and OpenAI-only options. After removal, rollback is a known-good qualified Nova deployment; `mock:dm` is for demos and previews, not production generation. There is no automatic fallback to OpenAI.

## Release bar

- The correct schema-valid card is the first tool attempt on at least 38 of 40 card turns (95%).
- All 10 text-only turns return a reply without tool calls; invalid card outputs: 0.
- Warm p95 is at most 5 seconds to the first valid card and 8 seconds to the final reply.
- Manually accept the homunculus voice and save/reload behavior. Record cold starts separately.
- If any bar fails, keep Production on OpenAI and do not cut over to an unqualified model.

## Non-security risks

| Risk | Mitigation |
| --- | --- |
| Wrong tool, bad arguments or lost persona | Use all five schemas and text-only turns in qualification. Improve descriptions or prompts; do not loosen validation to reach the bar. |
| Table latency | Measure time to card and final reply, not just time to first token. Keep reasoning off and place the function near Bedrock. |
| Rising per-card cost | Measure both steps and review token use and retries. Cost Anomaly Detection reports spend; it does not cap it. |
| Region availability or throttling | Confirm profile destinations and quotas in the target account before rollout. |
| SDK/provider and model lifecycle churn | Lock and test upgrades with Converse fixtures; repeat qualification before changing the model ID or provider major version. |
