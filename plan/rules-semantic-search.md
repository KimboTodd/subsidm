# Semantic rules search plan

Goal: recover SRD 5.2.1 passages that bundled keyword search misses without changing the quoted rule or making live play depend on AWS.

Status: Built in [#38](https://github.com/KimboTodd/subsidm/pull/38), [#44](https://github.com/KimboTodd/subsidm/pull/44) and [#45](https://github.com/KimboTodd/subsidm/pull/45), off until the stack is deployed and the live comparison is run. The live numbers decide whether MiniSearch only, Managed KB or fusion ships.

## Remaining steps

1. Deploy and ingest the corpus per the [Rules Knowledge Base runbook](../docs/runbooks/rules-knowledge-base.md).
2. Run the [live comparison](../docs/runbooks/rules-knowledge-base.md#live-comparison).
3. Choose MiniSearch only, Managed KB or fusion from the results.
4. Record the choice in [the architecture doc](../docs/architecture/rules.md) and mark the feature Done.

Design and current behavior live in [Rules architecture](../docs/architecture/rules.md).
