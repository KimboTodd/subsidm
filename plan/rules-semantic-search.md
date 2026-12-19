# Semantic rules search plan

Goal: recover SRD 5.2.1 passages that bundled keyword search misses without changing the quoted rule or making live play depend on AWS. See the [rules lookup plan](rules-lookup.md).

Status: Built in [#38](https://github.com/KimboTodd/subsidm/pull/38), [#44](https://github.com/KimboTodd/subsidm/pull/44) and [#45](https://github.com/KimboTodd/subsidm/pull/45), but off until the AWS stack is deployed and the live comparison runs. Live results decide whether we ship MiniSearch only, Managed KB or fusion.

## Evaluation

The held-out set has 15 DM questions and 15 paired, handwritten `lookup_rule` queries that were not used to tune MiniSearch. MiniSearch scored 1/15 top-1 and 3/15 top-3 for DM questions, and 13/15 top-1 and 15/15 top-3 for rule-term queries. This measures retrieval separately from query selection.

After [deploying and ingesting the corpus](../infra/README.md), run the live comparison with Node 24:

```sh
RULES_BEDROCK_KNOWLEDGE_BASE_ID=YOUR_KNOWLEDGE_BASE_ID \
RULES_BEDROCK_REGION=us-east-1 \
RULES_BEDROCK_LIVE_EVAL=1 \
RULES_EVAL_VERBOSE=1 pnpm test lib/rules/bedrock.live.test.ts
```

Replace the ID and Region with stack outputs. The eval uses the AWS SDK credential chain and skips without credentials. It reports MiniSearch, Managed KB and reciprocal-rank fusion on held-out and golden queries, with mean lookup times; verbose mode prints misses. Use a principal with `bedrock:Retrieve` permission.

## Design

Try [Amazon Bedrock Managed Knowledge Base](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-build-managed.html) first. It manages the store, embeddings and reranking; standard retrieval combines keyword and semantic search.

1. Export one S3 text file per SRD passage with its title, heading path and text. Store the stable `passage_id` in a [metadata sidecar](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-ds-s3.html).
2. `bedrockRulesSource()` calls [`Retrieve`](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_agent-runtime_Retrieve.html), not `RetrieveAndGenerate`. It maps sidecar IDs back to bundled passages and quotes the SRD with its existing attribution. The stack uses default chunking; the adapter requests extra hits, skips unknown IDs and deduplicates by passage ID before applying the limit.
3. `memoryRules` remains the default for guests, tests and `mock:dm`. Both Bedrock settings enable Managed KB retrieval in signed-in live chat, with MiniSearch fallback on errors, a 1.5-second timeout or no mapped passages. Fusion stays evaluation-only unless the live comparison shows it helps.
4. The live eval compares MiniSearch, Managed KB and `fusedRulesSource([memory, bedrock])` on held-out and golden queries. Use the same cases to compare exact-term regressions and lookup latency before choosing what ships.

| Search | Exact SRD terms | Paraphrases | Cost and latency | Offline / mock |
| --- | --- | --- | --- | --- |
| Bundled lexical | Strong baseline | Needs overlapping words or aliases | Local; no service charge | Yes |
| Managed KB hybrid | Searches keywords as well as meaning | Can match by meaning | Index storage and Retrieve calls; network wait | No, without app fallback |
| Customer-managed KB | Depends on store and search mode | Can match by meaning | Embeddings and store; network wait | No, without app fallback |
| Fused MiniSearch + KB | Keeps local lexical evidence | Adds KB candidates | Same remote charges; bounded wait | Yes, lexical only |

## Setup and cost

For stack deployment, corpus ingestion and `AppRetrievePolicyArn`, see [infra/README.md](../infra/README.md).

Managed KB pricing is $5 per GB-month of raw data indexed and $1 per 1,000 standard Retrieve calls; parsing, embeddings and reranking are included ([AWS pricing](https://aws.amazon.com/bedrock/pricing/)).

Fallback: use a customer-managed KB only if live results or needed control over chunking and the store justify separate embedding and storage costs.

## Region

Use `us-east-1`; see the [AWS list of supported Managed KB Regions](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-regions.html) and confirm support before deployment.
