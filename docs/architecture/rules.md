# Rules lookup and semantic search

Scope: 2024 rules only (SRD 5.2.1); 2014 rules and SRD 5.1 are out of scope.

## Lookup flow

1. The DM asks: "Can a grappled creature still cast spells?"
2. The model calls `lookup_rule({ query: 'grappled' })`; chat shows a card skeleton while it searches.
3. The tool searches the SRD and returns a `rule` card with the best passage open and up to three related passages collapsed.
4. The model adds one short in-character sentence that names the rule and gives the ruling plainly.
5. If no passage matches, the model says so in character and marks any suggestion as the DM's call.

The rule card keeps the exact SRD wording; the homunculus voice appears only in the chat line.

## Decisions

- **D1 — Search:** Bundled MiniSearch over the SRD corpus. It runs offline, signed out and on `mock:dm`.
- **D2 — Corpus:** Index the full SRD 5.2.1: rules, glossary, spells, equipment, magic items and monsters.
- **D3 — Saving:** Rule cards use the same Save action as other cards.
- **D4 — Source:** Use the pinned [downfallx/dnd-5e-srd-markdown](https://github.com/downfallx/dnd-5e-srd-markdown) copy, licensed CC-BY-4.0 and spot-checked against the official PDF.

The [SRD notice](../../data/srd-5.2.1/NOTICE.md) records its source and license; `lib/rules/attribution.ts` carries the attribution text into cards.

## Search design

- `memoryRules` is the default for guests, tests and `mock:dm`.
- `bedrockRulesSource()` is used only for signed-in chat when both `RULES_BEDROCK_KNOWLEDGE_BASE_ID` and `RULES_BEDROCK_REGION` are set.
- The adapter calls [`Retrieve`](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_agent-runtime_Retrieve.html), not `RetrieveAndGenerate`. It maps `passage_id` values from S3 metadata sidecars back to bundled passages and quotes the bundled text.
- Managed KB retrieval falls back to MiniSearch on errors, after a 1.5-second timeout or when no result maps to a bundled passage.
- Fusion runs only in the live comparison until results show it should ship.

| Search | Exact SRD terms | Paraphrases | Cost and latency | Offline / mock |
| --- | --- | --- | --- | --- |
| MiniSearch | Strong baseline | Needs overlapping words or aliases | Local; no service charge | Yes |
| Managed KB hybrid | Searches keywords as well as meaning | Can match by meaning | Index storage and Retrieve calls; network wait | No, without app fallback |
| Customer-managed KB | Depends on store and search mode | Can match by meaning | Embeddings and store; network wait | No, without app fallback |
| Fusion | Keeps local lexical evidence | Adds KB candidates | Same remote charges; bounded wait | Yes, lexical only |

The held-out MiniSearch set scored 1/15 top-1 and 3/15 top-3 for DM questions, and 13/15 top-1 and 15/15 top-3 for paired rule-term queries; it measures retrieval separately from query selection.

Managed KB pricing is $5 per GB-month of raw data indexed and $1 per 1,000 standard Retrieve calls; parsing, embeddings and reranking are included ([AWS pricing](https://aws.amazon.com/bedrock/pricing/)).

Use `us-east-1` for the Managed KB. The [AWS list of Managed KB Regions](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-regions.html) doesn't include the Nova source Region, `us-east-2`.

Fallback: use a customer-managed KB only if live results or needed control over chunking and storage justify separate embedding and storage costs.

For deployment and the [live comparison](../runbooks/rules-knowledge-base.md#live-comparison), see the runbook.

## Risks

| Area | Risk | Mitigation |
| --- | --- | --- |
| Licensing | Non-SRD text gets in | Only files listed in [NOTICE.md](../../data/srd-5.2.1/NOTICE.md) are indexed. |
| Licensing | Attribution is missing | The footer, card and copied text include it. |
| Data quality | Conversion errors in upstream Markdown | Pin the source commit, spot-check rules against the PDF and run golden queries. |
| Freshness | WotC publishes errata or a new SRD | Update the pinned copy and `NOTICE.md` together, then rerun golden queries. |
| Cost | A rules question needs another model step | Return at most four passages; the chat route allows three steps. |
| Quality | Whole-sentence queries rank poorly | Ask for rule terms in the tool description and catch regressions with golden queries. |
