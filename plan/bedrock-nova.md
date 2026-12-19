# Move chat generation to Amazon Nova on Bedrock

Status: Code merged in [#39](https://github.com/KimboTodd/subsidm/pull/39) and [#47](https://github.com/KimboTodd/subsidm/pull/47); Production stays on OpenAI.

## Remaining steps, in order

1. Complete AWS setup in the [Nova runbook](../docs/runbooks/bedrock-nova.md).
2. Run the paid 50-turn qualification with synthetic prompts; the [release bar is in the runbook](../docs/runbooks/bedrock-nova.md#opt-in-50-turn-release-check).
3. Cut over Production and run a manual smoke test: sign in, save a rendered card, reload chat and saved cards, and confirm no invalid card renders. If checks fail, pause or revert the configuration and keep a known-good deployment for rollback.
4. After a successful cutover, open a cleanup PR to remove the `openai` registry entry, `@ai-sdk/openai`, `OPENAI_API_KEY` documentation and OpenAI-only options. After removal, rollback is a known-good qualified Nova deployment; `mock:dm` is for demos and previews, not production generation. There is no automatic fallback to OpenAI.

## Non-security risks

| Risk | Mitigation |
| --- | --- |
| Wrong tool, bad arguments or lost persona | Use all five schemas and text-only turns in qualification. Improve descriptions or prompts; do not loosen validation to reach the bar. |
| Table latency | Measure time to card and final reply, not just time to first token. Keep reasoning off and place the function near Bedrock. |
| Rising per-card cost | Measure both steps and review token use and retries. Cost Anomaly Detection reports spend; it does not cap it. |
| Region availability or throttling | Confirm profile destinations and quotas in the target account before rollout. |
| SDK/provider and model lifecycle churn | Lock and test upgrades with Converse fixtures; repeat qualification before changing the model ID or provider major version. |
