# Semantic rules search plan

Goal: recover SRD 5.2.1 passages that bundled keyword search misses, without changing the quoted rule or making live play depend on AWS. Status: **Implemented offline; pending credentialed deployment and ranking comparison**. See the [rules lookup plan](rules-lookup.md).

## Evaluation

`lookup_rule` already asks the model to turn the DM's question into rule terms. MiniSearch distinguishes exact SRD terms like *Grappled* and *Restrained*, has no per-query service cost, and runs offline, on `mock:dm`, and in deterministic tests. Its weak spots are paraphrases with no SRD terms and a golden set we've already tuned against.

The held-out eval replaces waiting for repeated misses in logs. It scores 15 DM questions and 15 paired, handwritten examples of `lookup_rule` queries that were not used to tune MiniSearch. On the held-out set, MiniSearch scored 1/15 top-1 and 3/15 top-3 for DM questions, and 13/15 top-1 and 15/15 top-3 for rule-term queries. This measures retrieval separately from query selection: a vector index can't recover context it never receives.

After [deploying and ingesting the corpus](../infra/README.md), run the live comparison with Node 24:

```sh
RULES_BEDROCK_KNOWLEDGE_BASE_ID=YOUR_KNOWLEDGE_BASE_ID \
RULES_BEDROCK_REGION=us-east-1 \
RULES_BEDROCK_LIVE_EVAL=1 \
RULES_EVAL_VERBOSE=1 pnpm test lib/rules/bedrock.live.test.ts
```

Replace the ID and Region with the stack outputs. The eval uses the AWS SDK default credentials chain and skips without credentials. It reports MiniSearch, Managed Bedrock and reciprocal-rank fusion on both held-out inputs and the existing golden set, with mean lookup times; `RULES_EVAL_VERBOSE=1` also prints misses. Run it with a principal permitted to `bedrock:Retrieve` on this KB.

## Design

Try [Amazon Bedrock Managed Knowledge Base](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-build-managed.html) first. Bedrock manages the store, embeddings, and reranking, and standard retrieval combines keyword and semantic search. Keep a customer-managed KB as the alternative if we need more control over chunking or the vector store.

1. Export one S3 text file per SRD passage with its title, heading path, and text. Put the stable ID in a [`.metadata.json` sidecar](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-ds-s3.html) (10 KB max), using `passage_id` because underscore-prefixed names are reserved.
2. `bedrockRulesSource()` calls [`Retrieve`](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_agent-runtime_Retrieve.html), not `RetrieveAndGenerate`, with [`managedSearchConfiguration.numberOfResults`](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-test-config.html). Retrieve returns the sidecar's `passage_id` in each hit's [`metadata`](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_agent-runtime_KnowledgeBaseRetrievalResult.html), so the adapter looks up the bundled `RulePassage` and quotes the SRD verbatim with its existing attribution. The stack uses default chunking; the adapter requests extra hits, skips unknown IDs, and deduplicates by passage ID in rank order before applying the passage limit.
3. Memory remains the default and the only source for guest chat, `mock:dm`, and unit tests. Setting both `RULES_BEDROCK_KNOWLEDGE_BASE_ID` and `RULES_BEDROCK_REGION` explicitly enables the Managed KB hybrid ranking for signed-in chat, falling back to MiniSearch on errors, a 1.5-second timeout, or no mapped results. The evaluation compares it to `fusedRulesSource([memory, bedrock])`, which runs both searches in parallel and sums `1 / (60 + rank)` per passage ID. Keep fusion out of the app unless the live evaluation shows it helps. Retrieval stays behind `RulesSource`, per the [portability rule](../docs/vision.md).
4. Use the golden cases as a contract suite for every adapter. Run live Bedrock and fusion checks against the same suite in an opt-in AWS-credentialed integration test. Compare held-out and model-query hit rates, exact-term regressions, and lookup latency before choosing the online ranking.

| Search | Exact SRD terms | Paraphrases | Cost and latency | Offline / mock |
|---|---|---|---|---|
| Bundled lexical | Strong baseline | Needs overlapping words or aliases | Local; no service charge | Yes |
| Managed KB hybrid | Searches keywords as well as meaning | Can match by meaning | Index storage and Retrieve calls; network wait | No, without app fallback |
| Customer-managed KB | Depends on store and search mode | Can match by meaning | Embeddings and store; network wait | No, without app fallback |
| Fused MiniSearch + KB | Keeps local lexical evidence | Adds KB candidates | Same remote charges; bounded wait | Yes, lexical only |

## Setup and cost

On Vercel, the app uses the same OIDC role as Nova (`AWS_ROLE_ARN`). Attach the
stack's `AppRetrievePolicyArn` to that role. Local app runs without
`AWS_ROLE_ARN` and live eval runs use the AWS SDK default credentials chain.

Start with Managed KB defaults. [AWS lists](https://aws.amazon.com/bedrock/pricing/) $5 per GB-month of raw data indexed (the SRD is about 1.9 MB before export) and $1 per 1,000 standard Retrieve calls. Managed parsing, embeddings, and reranking are included. A custom embedding model must produce 1,024-dimensional float32 vectors. Retrieval does not generate the chat ruling.

The customer-managed alternative can use [no chunking](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-data-source-customize-ingestion.html), [S3 Vectors for semantic retrieval](https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-vectors-bedrock-kb.html), or [OpenSearch Serverless with a filterable text field for hybrid search](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-test-config.html). Budget separately for embeddings and the store: [S3 Vectors](https://aws.amazon.com/s3/pricing/) charges for writes, storage, and queries; [OpenSearch Serverless](https://aws.amazon.com/opensearch-service/pricing/) charges for compute and storage. Re-export and sync on pinned SRD changes whichever option we choose.

## Regions

Pick a supported KB Region near the app deployment, such as `us-east-1` for a US East deployment or `us-west-2` for US West. The [current AWS Region list](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-regions.html) includes:

- Americas: `us-east-1`, `us-west-2`, `sa-east-1`.
- Europe: `eu-west-1`, `eu-west-2`, `eu-central-1`.
- Asia Pacific: `ap-northeast-1`, `ap-south-1`, `ap-southeast-1`, `ap-southeast-2`.
- AWS GovCloud (US-West): `us-gov-west-1`. Only the S3 connector and Custom data source are available. Bring a Bedrock embedding model and, if needed, a reranking model; agentic retrieval is unavailable.
