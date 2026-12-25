# Rules Knowledge Base runbook

## Deploy and ingest

Use AWS CLI v2 with the Managed Knowledge Base API, `jq`, and credentials from
an AWS CLI profile (`AWS_PROFILE`) or the standard environment variables
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN` for
temporary credentials.

First deploy AppAccess as described in the
[AppAccess runbook](bedrock-nova.md#deploy-app-access). Then, once, bootstrap
N. Virginia before deploying the rules stack:

```sh
pnpm --dir infra exec cdk bootstrap 'aws://*/us-east-1'
```

The rules stack stays in `us-east-1` because
[Managed Knowledge Bases](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-regions.html)
aren't available in `us-east-2`. Then deploy and ingest from the repo root:

```sh
export AWS_PAGER=""
pnpm --dir infra exec cdk deploy SubsidmRulesKnowledgeBase --exclusively \
  --outputs-file cdk.out/rules-outputs.json

outputs=infra/cdk.out/rules-outputs.json
stack='.SubsidmRulesKnowledgeBase'
kb=$(jq -er "$stack.KnowledgeBaseId" "$outputs")
source_id=$(jq -er "$stack.DataSourceId" "$outputs")
bucket=$(jq -er "$stack.CorpusBucketName" "$outputs")
region=$(jq -er "$stack.Region" "$outputs")

export_dir=$(mktemp -d)/corpus
pnpm --dir infra export:corpus "$export_dir"
aws s3 sync "$export_dir/" "s3://$bucket/" --region "$region" --delete

job=$(aws bedrock-agent start-ingestion-job --region "$region" \
  --knowledge-base-id "$kb" --data-source-id "$source_id" \
  --query ingestionJob.ingestionJobId --output text)
aws bedrock-agent get-ingestion-job --region "$region" \
  --knowledge-base-id "$kb" --data-source-id "$source_id" \
  --ingestion-job-id "$job" --query ingestionJob
```

Repeat `get-ingestion-job` until the status is `COMPLETE`. Check
`statistics.numberOfDocumentsFailed` is zero. Then verify retrieval returns
the bundled passage ID:

```sh
aws bedrock-agent-runtime retrieve --region "$region" \
  --knowledge-base-id "$kb" \
  --retrieval-query '{"text":"prone condition"}' \
  --retrieval-configuration '{"managedSearchConfiguration":{"numberOfResults":3}}' \
  --query 'retrievalResults[].metadata.passage_id'
```

Expect `rules-glossary/rules-definitions/prone-condition` among the results.
For production lookups, set `RULES_BEDROCK_KNOWLEDGE_BASE_ID` from the
`KnowledgeBaseId` output. The stack attaches the retrieval policy to the same
Vercel OIDC role used by Nova.
Local runs without `AWS_ROLE_ARN` and live eval runs use the AWS SDK default
credentials chain.
Re-export into a fresh directory, sync, and start a new ingestion job
when the bundled SRD changes. The sync command targets only the dedicated
corpus bucket and removes objects absent from the new export.

## Permissions

- **Bootstrap:** The [CDK bootstrap guide](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping-env.html)
  gives `cloudformation:*`, `ecr:*`, `ssm:*`, `s3:*`, and `iam:*` as the
  starter policy for bootstrapping a fresh environment.
- **Deploy:** The caller needs `sts:AssumeRole` for the CDK deployment role in
  the target account and Region. The standard bootstrap grants
  `AdministratorAccess` to its CloudFormation execution role. If the account
  uses a custom execution policy, grant the [CloudFormation handler permissions](https://schema.cloudformation.us-east-1.amazonaws.com/CloudformationSchema.zip)
  for `AWS::S3::Bucket`, `AWS::S3::BucketPolicy`, `AWS::IAM::Role`,
  `AWS::IAM::ManagedPolicy`, `AWS::Bedrock::KnowledgeBase`, and
  `AWS::Bedrock::DataSource`, as applicable to this configuration. In
  particular, the execution role needs `iam:PassRole` for the KB service role
  to `bedrock.amazonaws.com` and `iam:AttachRolePolicy` for the app role.
- **Upload and sync:** The operator needs `s3:ListBucket` on the output corpus
  bucket, `s3:PutObject` and `s3:DeleteObject` on objects in that bucket, and
  `bedrock:StartIngestionJob` and `bedrock:GetIngestionJob` on the output KB.
- **Verify and run the app:** The caller needs `bedrock:Retrieve` on the
  output KB ARN. The KB service role itself needs only `s3:ListBucket` and
  `s3:GetObject` for the corpus bucket.

## Live comparison

After [deploying and ingesting the corpus](#deploy-and-ingest), run the live comparison with Node 24:

```sh
RULES_BEDROCK_KNOWLEDGE_BASE_ID=YOUR_KNOWLEDGE_BASE_ID \
RULES_BEDROCK_LIVE_EVAL=1 \
RULES_EVAL_VERBOSE=1 pnpm test lib/rules/bedrock.live.test.ts
```

Replace the ID with the `KnowledgeBaseId` stack output. The eval uses the AWS SDK credential chain and skips without credentials. It reports MiniSearch, Managed KB and reciprocal-rank fusion on held-out and golden queries, with mean lookup times; verbose mode prints misses. Use a principal with `bedrock:Retrieve` permission.
