# Rules lookup plan

Status: **Done** ([#23](https://github.com/KimboTodd/subsidm/pull/23), [#24](https://github.com/KimboTodd/subsidm/pull/24), [#25](https://github.com/KimboTodd/subsidm/pull/25)).

Goal: the DM asks a rules question and Subsidm answers in seconds. It quotes the 2024 5e rule (SRD 5.2.1), shows the rule text as a card, and adds one in-character line with the ruling stated plainly. This is the "Rules lookup" row in the [feature plan](features.md).

Scope: 2024 rules only (SRD 5.2.1). The 2014 rules and SRD 5.1 are out of scope.

## Settled decisions

- **D1 — Search:** Bundled MiniSearch over the SRD corpus. It runs offline, signed out and on `mock:dm`.
- **D2 — Corpus:** Use the whole SRD 5.2.1: rules, glossary, spells, equipment, magic items and monsters.
- **D3 — Saving:** Rule cards use the same Save action as other cards.
- **D4 — Source:** Use the pinned [downfallx/dnd-5e-srd-markdown](https://github.com/downfallx/dnd-5e-srd-markdown) copy, licensed CC-BY-4.0 and spot-checked against the official PDF.

## How a lookup shows up in chat

1. The DM asks: "Can a grappled creature still cast spells?"
2. The model calls `lookup_rule({ query: 'grappled' })`; chat shows a card skeleton while it searches.
3. The tool searches the SRD and returns a `rule` card with the best passage open and up to three related passages collapsed.
4. The model adds one short in-character sentence that names the rule and gives the ruling plainly.
5. If no passage matches, the model says so in character and marks any suggestion as the DM's call.

The card carries the exact SRD wording; the homunculus voice appears only in the chat line. See the [card design](../docs/architecture/cards.md) and [vision](../docs/vision.md).

## Required attribution

> This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The original research is in this file's history at commit `b3f3747`.

## Later

- [Semantic rules search](rules-semantic-search.md) is built and off until AWS setup; the live comparison decides whether it ships.
- A `/rules` quick-search box for Play mode.
- House rules scoped to a campaign.
- An MCP adapter if a well-kept hosted SRD 5.2.1 server appears.

## Risks

| Area | Risk | Mitigation |
| --- | --- | --- |
| Licensing | Non-SRD text gets in | Only files listed in `NOTICE.md` are indexed. |
| Licensing | Attribution is missing | The footer, card and copied text include it. |
| Data quality | Conversion errors in upstream Markdown | Pin the source commit, spot-check rules against the PDF and run golden queries. |
| Freshness | WotC publishes errata or a new SRD | Update the pinned copy and `NOTICE.md` together, then rerun golden queries. |
| Cost | A rules question needs another model step | Return at most four passages; the chat route allows three steps. |
| Quality | Whole-sentence queries rank poorly | Ask for rule terms in the tool description and catch regressions with golden queries. |
