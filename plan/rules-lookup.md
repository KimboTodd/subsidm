# Rules lookup plan

Goal: the DM asks a rules question and Subsidm answers in seconds. It quotes the 2024 5e rule (SRD 5.2.1), shows the rule text as a card, and adds one in-character line with the ruling stated plainly. This is the "Rules lookup" row in the [feature plan](features.md).

Scope: 2024 rules only (SRD 5.2.1). The 2014 rules and SRD 5.1 are out of scope.

## Open decisions

| # | Decision | Recommended | Alternative |
|---|---|---|---|
| D1 | Where the v1 search runs | **Bundled index in the app** (MiniSearch over the SRD text): no new service, works signed out, on the mock model and in CI | Upstash Redis Search with `HYBRID` fields: better at paraphrased questions, but needs an ingest step and a Redis database |
| D2 | How much of the SRD goes in v1 | **The whole SRD 5.2.1** (rules, glossary, spells, equipment, magic items, monsters; about 1.9 MB of text) | Only the rules chapters and the Rules Glossary (about 190 KB) |
| D3 | Can rule cards be saved to the library? | **Yes**, with the same Save button as other cards, so the DM keeps the rules they look up often | Rule cards show in chat only |
| D4 | Where the rules text comes from | **A pinned copy of [downfallx/dnd-5e-srd-markdown](https://github.com/downfallx/dnd-5e-srd-markdown)** (CC-BY-4.0), spot-checked against the official PDF | Our own conversion of the [official PDF](https://www.dndbeyond.com/srd) |

## How a lookup shows up in chat

It's a **tool that returns a card**. This matches the card design in [cards.md](../docs/architecture/cards.md), which already reserves a `rule` kind as "the output of `lookupRule`, not a `create_` tool".

1. The DM asks: "Can a grappled creature still cast spells?"
2. The model calls `lookup_rule({ query: 'grappled' })`. Chat shows the card skeleton while it searches.
3. The tool searches the SRD and returns a `rule` card: the best passage in full, plus up to three related passages collapsed (for example *Grappled [Condition]*, *Grappling*, *Unarmed Strike*).
4. The model adds one short in-character line that gives the ruling plainly and names the rule. For example: "The Grappled condition stops your feet, not your tongue: Speed 0, and Disadvantage on attacks against anyone but the grappler. Spellcasting is untouched, master."
5. If nothing relevant comes back, Subsidm says so in character and marks any suggestion as the DM's call.

The card carries the exact SRD wording, so the DM reads the rule itself rather than a paraphrase. The homunculus voice only appears in the chat line, never inside the card. That follows the [vision](../docs/vision.md): always in character, with rules stated plainly.

## Research summary

Researched against primary sources on 2026-12-15 and 2026-12-16. **[unverified]** marks claims we couldn't check end to end.

### Existing D&D MCP servers: none fit as-is

The AI SDK's MCP client ([`@ai-sdk/mcp`](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools)) needs an HTTP server for production. Its docs describe stdio as local-only.

| Server | Data | Transport | License | Fit |
|---|---|---|---|---|
| [gregario/dnd-oracle](https://github.com/gregario/dnd-oracle) (npm 0.2.4) | Bundled SRD in SQLite, 20 tools [README] | stdio | MIT | No: stdio |
| [mischief-dev/opendm-engine](https://github.com/mischief-dev/opendm-engine) | SRD 5.2 search engine [README] | stdio, Python | MIT | No: stdio |
| [Obscuretone/dnd-rules-mcp](https://github.com/Obscuretone/dnd-rules-mcp) | Full SRD 5.2.1 with citations [README] | stdio, Python | not declared | No: stdio, unclear license |
| [chaoz23/srdcheck](https://github.com/chaoz23/srdcheck) | SRD 5.2.1 rule checks, alpha | stdio | not declared | No |
| [heffrey78/dnd-mcp](https://github.com/heffrey78/dnd-mcp), [justinritchie/dnd-rules-mcp-server](https://github.com/justinritchie/dnd-rules-mcp-server) | Proxy Open5e | stdio | none | No: no license |
| [procload/dnd-mcp](https://github.com/procload/dnd-mcp) | Proxies dnd5eapi (2014) | stdio | MIT | No: 2014 rules, last updated 2025-03 |
| Pipeworx `dnd5e` ([MCP registry](https://registry.modelcontextprotocol.io)) | 2014 spells, monsters and classes; no rules text | HTTP | terms not reviewed | No: no rules text, plus a large unrelated tool catalogue |
| D&D Beyond MCPs | The user's D&D Beyond account | stdio | n/a | No: unofficial endpoints and non-SRD content |

### Rules data and licensing

| Source | License | What it covers | Notes |
|---|---|---|---|
| [SRD 5.2.1](https://www.dndbeyond.com/srd) (364-page PDF, published 2025-12-08) | **CC-BY-4.0** | All 2024 rules we can serve: Playing the Game, Rules Glossary, Gameplay Toolbox, spells, monsters, magic items | Needs the attribution sentence below |
| Non-SRD books (PHB, DMG, MM beyond the SRD, D&D Beyond purchases) | Not licensed | n/a | Never ingested or served |
| [downfallx/dnd-5e-srd-markdown](https://github.com/downfallx/dnd-5e-srd-markdown) | LICENSE file is CC-BY-4.0 with the SRD attribution | SRD 5.2.1 as 13 Markdown files, including `rules-glossary.md` | Spot-checked: *Grappled* and *Grappling* match the SRD wording. Full accuracy **[unverified]**. |
| [Open5e](https://api.open5e.com) v2 | Per document. `srd-2024` is CC-BY-4.0; other documents are third-party. | 56 `srd-2024` rules entries | Results mix sources unless filtered. `search=` didn't narrow results in our probe. |
| [dnd5eapi](https://www.dnd5eapi.co) ([5e-bits](https://github.com/5e-bits/5e-srd-api)) | Code MIT; content is SRD | The 2024 data has no rules or glossary collection | Fine for 2014 stat blocks, not for 2024 rulings |

Required attribution, wherever SRD text appears:

> This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

### Retrieval options

| Option | Effort | Cost at our scale | Quality | Portability |
|---|---|---|---|---|
| **Bundled MiniSearch index** ([minisearch](https://www.npmjs.com/package/minisearch) 7.2.0, MIT) | Low | Free | Measured on the full SRD: 2,667 heading chunks, 176 ms index build, under 3 ms per keyword query. It finds *Grappled*, *Opportunity Attacks*, *Cover*, *Concentration*, *Exhaustion* and *Long Rest* in the top 3. Full-sentence questions rank poorly, so the model sends rule terms. | No vendor. Runs on any host. |
| Upstash Redis Search, `HYBRID` fields ([docs](https://upstash.com/docs/redis/search/hybrid-search)) | Medium: ingest script and index | Billed as ordinary Redis commands. Embeddings are included and need no API key of our own [Upstash docs]. Free-tier and Vercel KV support **[unverified]**. | Full-text plus semantic matching (`$rrf`), so it handles paraphrases | Already a dependency (`@upstash/redis` 1.41.1 exposes `search`). Doesn't depend on the chat model. |
| Upstash Vector | Medium | Free up to 10K ops/day | Semantic first | A second Upstash product that Redis Search makes unnecessary |
| AWS Bedrock Knowledge Bases | High: S3, KB, IAM, sync | $1 per 1,000 Retrieve calls plus vector store (managed KB $5/GB/month; OpenSearch Serverless has minimum OCUs) | Good | Fits only if hosting moves to AWS. The model moving to Bedrock doesn't change this. |
| Existing MCP server | Low if hosted, but none are | n/a | Varies | Third-party tool shapes and tokens |
| Paste the glossary into the prompt | Trivial | About 18K extra tokens on every rules question **[estimate]** | Glossary only | n/a |

## Recommendation

Build a small `RulesSource` boundary over a pinned copy of SRD 5.2.1, with a bundled MiniSearch index (D1). Expose it as one `lookup_rule` tool that returns a `rule` card.

Why:
- It's legal: we serve only CC-BY-4.0 text, with attribution.
- It works today: no stdio servers and no new service.
- It's free and testable: works with `AI_MODEL=mock:dm`, signed out, and in CI.
- It doesn't care which model runs: the tool is a plain AI SDK `tool()` and search doesn't use the model.
- It follows the existing design: the card registry, saving and copying all apply to rules unchanged.

What we don't build: an MCP server, a rules API, embeddings or a vector store (Upstash does this for us if we ever need it), PDF parsing (we use the existing conversion), or a rules engine. The model reads cited text, and the DM decides.

### Model move (OpenAI to Nova on Bedrock)

Nothing in this plan depends on the model provider:
- `lookup_rule` is a standard AI SDK tool.
- `RulesSource` has no model dependency.
- The Upstash option creates embeddings on Upstash's side.

The one shared requirement is the one [cards.md](../docs/architecture/cards.md) already lists for the Nova change: check that Nova streams tool calls before making it the default.

## Design

### `RulesSource` (`lib/rules/types.ts`)

```ts
export interface RulePassage {
  id: string;        // stable: 'rules-glossary/grappled-condition'
  title: string;     // 'Grappled [Condition]'
  path: string[];    // ['Rules Glossary', 'Rules Definitions', 'Grappled [Condition]']
  text: string;      // verbatim SRD Markdown
}

export interface RulesSource {
  search(query: string, opts?: { limit?: number }): Promise<RulePassage[]>;
}
```

`lib/rules/index.ts` exports `rules: RulesSource`, which is the bundled index in v1. A second adapter (Upstash, or Bedrock after an AWS move) is one new file plus a `RULES_SOURCE` switch, following `lib/storage/index.ts`.

### `rule` card kind (`lib/cards/kinds/rule.ts`)

```ts
data: {
  query: string;
  passages: RulePassage[];   // 1–4; the first is shown open
}
title: data => data.passages[0]?.title ?? data.query
toText: passages as Markdown, then the SRD attribution
```

This needs a registry contract change, so it goes in its own PR and updates [cards.md](../docs/architecture/cards.md) in the same PR:
- `CardType` gains `createTool?: boolean` (default `true`). `cardTools()` skips kinds where it is `false`, so there is no `create_rule`.
- `cardFromToolPart` and the filter in `ChatMessage` recognise `tool-lookup_rule` as well as `tool-create_*`, through one `isCardToolPart(part)` helper.

Everything else already works for rule cards:
- `hasAssistantContent` counts them, so the chat is persisted.
- `cardToText` makes them copyable.
- `CardView` gives them the frame, Save button and fallback.

### `lookup_rule` tool (`lib/rules/tool.ts`)

```ts
export function rulesTools(rules: RulesSource): ToolSet {
  return {
    lookup_rule: tool({
      description:
        'Look up the 2024 D&D rules (SRD 5.2.1). Pass rule terms, not the whole question: "grappled", "opportunity attack", "cover".',
      inputSchema: z.object({ query: z.string().min(2).max(80) }),
      execute: async ({ query }) => ({
        kind: 'rule',
        version: 1,
        data: { query, passages: await rules.search(query, { limit: 4 }) },
      }),
    }),
  };
}
```

`app/api/chat/route.ts`: `tools: { ...cardTools(), ...rulesTools(rules) }` and `stopWhen: stepCountIs(3)`. This leaves room for a second lookup before the in-character line.

### Prompt (`lib/ai/prompts.ts`)

Replace "For all other requests, including rules and advice, reply in Markdown" with:
- For any rules question, call `lookup_rule` with the rule's name or key terms before answering. Never answer rules from memory.
- After the card, add one or two in-character sentences that give the ruling plainly and name the rule. Don't repeat the card's text.
- If the passages don't answer the question, say so and offer a ruling marked as the DM's call.

### Mock model (`lib/ai/mock.ts`)

The rules branch today streams a hard-coded grappling answer in 2014 wording (an opposed Athletics check). Replace it with a `lookup_rule` tool call for `grappled`, then an in-character follow-up line. The tool runs the real bundled index, so the mock covers the whole lookup without spending tokens.

### Rendering

- `components/cards/rule-card.tsx`: the first passage shows open with its heading path and Markdown text. Related passages are collapsed (`details`). A footer reads "SRD 5.2.1 · CC-BY-4.0" and links to the attribution.
- Register the renderer in `card-view.tsx`.
- `components/footer.tsx` gains the SRD attribution link.

### Bundling the text

- `data/srd-5.2.1/*.md` holds the pinned upstream files, plus `NOTICE.md` with the upstream repo, the commit and the attribution.
- `**/*.md` is already in oxfmt's `ignorePatterns`.
- The index builds the first time a lookup runs and is cached for the life of the function (about 180 ms once per cold start, measured locally).
- `next.config.js` adds `outputFileTracingIncludes: { '/api/chat': ['./data/srd-5.2.1/**'] }` so the files ship with the function ([Next.js docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)).

### Env vars

None in v1. `RULES_SOURCE` arrives with a second adapter.

## Work plan

| PR | Owns | Depends on | Done when |
|---|---|---|---|
| 1 Rules corpus and search | `data/srd-5.2.1/`, `lib/rules/{types,chunk,memory,index,attribution}.ts`, `minisearch` dependency, `next.config.js` tracing | main | Golden queries pass: about 25 DM questions, each with its expected passage in the top 3 |
| 2 Rule card | `lib/cards/kinds/rule.ts`, registry `createTool` and `isCardToolPart`, rule fixture, `components/cards/rule-card.tsx`, `card-view.tsx`, `chat-message.tsx`, update `docs/architecture/cards.md` | main | The fixture renders, saves, copies with attribution, and is excluded from `cardTools()` |
| 3 Lookup in chat | `lib/rules/tool.ts`, `app/api/chat/route.ts`, `lib/ai/prompts.ts`, `lib/ai/mock.ts`, `components/footer.tsx`, `plan/features.md` status | 1, 2 | On `mock:dm`: ask a rules question, see the card and the in-character line, save it, reload, and the card is in the panel |

PRs 1 and 2 touch separate files and can run in parallel.

### Tests (Vitest; CI already runs lint, format, type-check and test)

- `lib/rules/chunk.test.ts`: heading paths, ids stay the same between runs, no empty chunks, and known entries exist.
- `lib/rules/memory.test.ts`: the golden query set. Later adapters reuse it as a contract suite.
- `lib/rules/tool.test.ts`: input limits, passage limit, and an empty result.
- `lib/cards/registry.test.ts`: the rule fixture parses, `tool-lookup_rule` parts parse, and there is no `create_rule`.
- `lib/ai/mock.test.ts`: a rules prompt emits `lookup_rule`, then the follow-up line.
- `components/chat-message.test.tsx` and `card-view.test.tsx`: the rule card renders with its attribution, and the skeleton shows while it searches.

## Later

- [Semantic rules search with a Bedrock Knowledge Base](rules-semantic-search.md), if real use shows paraphrased queries missing. Upstash Redis Search remains an alternative (D1).
- A `/rules` quick-search box that calls `rules.search` directly with no model call, for play mode.
- House rules that the DM adds alongside the SRD, scoped to a campaign.
- An MCP adapter, if a well-kept hosted SRD 5.2.1 server appears.

## Risks

| Area | Risk | Mitigation |
|---|---|---|
| Licensing | Non-SRD text gets in | Only files listed in `NOTICE.md` are indexed. A test checks this. |
| Licensing | Attribution missing | Attribution appears in the footer, on the card and in copied text |
| Data quality | Conversion errors in the upstream Markdown | Pin the commit, spot-check high-traffic rules against the PDF, and use the golden queries |
| Freshness | WotC publishes errata or a new SRD | Update the pinned copy and `NOTICE.md` in one PR, then rerun the golden queries |
| Cost | An extra model step per rules question | Short passages (at most 4), and `stepCountIs(3)` |
| Quality | The model sends whole sentences, which rank poorly | The tool description asks for rule terms. The golden queries catch regressions. See the [semantic search plan](rules-semantic-search.md) if real queries miss. |

## Not verified yet

- Upstash Redis Search on the free plan and on Vercel-provisioned databases (only matters for the D1 alternative).
- Full accuracy of the upstream Markdown beyond the spot-checks.
- Tool lists and data counts in the MCP server READMEs (we didn't run the servers).
