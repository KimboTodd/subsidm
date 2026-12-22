# Feature plan

This is the running tracker of what Subsidm delivers. The [vision](../docs/vision.md) explains why.

Status: **Done**, **Built, off** (merged, but needs manual setup before it runs in production), **Next** (up next), **Later** (planned), **Proposed** (needs a go-ahead) or **Future** (wanted, not yet planned).

| Feature | Status |
|---|---|
| In-character chat that generates on demand | Done |
| No-key mock model for testing | Done |
| Cards: generated items show as cards in chat, built as a pluggable system so card types can be added or removed easily (first set: character, NPC, names, location, item). [Design](../docs/architecture/cards.md) | Done |
| Saved cards, in the browser and synced when signed in | Done |
| Sign in with Google (replaces GitHub) | Done |
| [Rules lookup](../docs/architecture/rules.md) that quotes the 2024 5e SRD 5.2.1 | Done ([#23](https://github.com/KimboTodd/subsidm/pull/23), [#24](https://github.com/KimboTodd/subsidm/pull/24), [#25](https://github.com/KimboTodd/subsidm/pull/25)) |
| [Play mode](../docs/architecture/play.md): party overview, initiative and dice roller | Done ([#29](https://github.com/KimboTodd/subsidm/pull/29), [#30](https://github.com/KimboTodd/subsidm/pull/30), [#32](https://github.com/KimboTodd/subsidm/pull/32), [#33](https://github.com/KimboTodd/subsidm/pull/33), [#34](https://github.com/KimboTodd/subsidm/pull/34), [#36](https://github.com/KimboTodd/subsidm/pull/36), [#41](https://github.com/KimboTodd/subsidm/pull/41)) |
| Prep and play modes, with the homunculus chat on both | Done ([#31](https://github.com/KimboTodd/subsidm/pull/31)) |
| [Chat on Amazon Nova 2 Lite through Bedrock](bedrock-nova.md) | Built, off ([#39](https://github.com/KimboTodd/subsidm/pull/39), [#47](https://github.com/KimboTodd/subsidm/pull/47)). Production stays on OpenAI until AWS setup and the paid qualification pass. |
| [Semantic SRD search with Amazon Bedrock Knowledge Bases](rules-semantic-search.md) | Built, off ([#38](https://github.com/KimboTodd/subsidm/pull/38), [#44](https://github.com/KimboTodd/subsidm/pull/44), [#45](https://github.com/KimboTodd/subsidm/pull/45)). Keyword search stays on until the AWS stack is deployed and the live comparison is run. |
| Campaigns that group chats and cards and hold game context | Next |
| Player sheets: the DM sees each player's stats at a glance | Later |
| Player inventory: the DM sees what items exist across the party | Later |
| `/rules` quick-search box in Play | Later |
| House rules scoped to a campaign | Later |
| MCP adapter if a maintained hosted SRD 5.2.1 server appears | Future |
| Homunculus tools that look up the board and everything the DM has saved for the game. The active chat is already in the model's context. | Later |
| Edit monster and NPC HP in the initiative drawer | Later |
| Save the Play board to the account when signed in, so it opens on any device. Last save wins; no live sync between tabs. Signed out stays browser-only. | Proposed |
| Move server storage (chats, saved cards) from Upstash Redis to DynamoDB behind the existing `DocumentStore` interface, provisioned in the AWS CDK app and using the same Vercel AWS role as Bedrock. Do it before campaigns add more data. Previews fall back to in-memory storage. | Proposed |
| Replace the card-load Retry buttons with "Reload the page to try again", keeping the 3 automatic tries and the error state | Proposed |
| Player-facing app: shared dice, initiative, inventory and health | Future |

## Manual steps

- **AWS setup**, one role for both Bedrock features: follow the [Nova runbook](../docs/runbooks/bedrock-nova.md) and the [Rules Knowledge Base runbook](../docs/runbooks/rules-knowledge-base.md).
- **Live checks after setup:** the [paid Nova qualification](../docs/runbooks/bedrock-nova.md#opt-in-50-turn-release-check) decides the cutover; the [rules live comparison](../docs/runbooks/rules-knowledge-base.md#live-comparison) decides which search ships.
- **Google sign-in:** create the OAuth client and set the Production variables per the [runbook](../docs/runbooks/google-sign-in.md) before the switch deploys.
- Browser-test signed-in chat history once Google OAuth and Upstash keys are set.
- **Decisions:** the **Proposed** rows above.
