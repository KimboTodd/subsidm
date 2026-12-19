# Managed SRD Knowledge Base

This standalone TypeScript CDK package provisions the Amazon Bedrock Managed
Knowledge Base, its S3 connector, and a managed policy that grants
`bedrock:Retrieve` on only this knowledge base. The app does not need this
package installed to build or run.

## Offline checks

With Node 24 and pnpm installed, run from the repo root:

```sh
pnpm --dir infra install --frozen-lockfile
pnpm --dir infra type-check
pnpm --dir infra test
AWS_EC2_METADATA_DISABLED=true pnpm --dir infra synth
```

Synthesis does not look up AWS resources or require AWS credentials. The stack
defaults to `us-east-1`; set `AWS_REGION` to override it. Use a
[supported commercial Region](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-managed-regions.html)
with service-managed embeddings.

## Deploy and ingest

Use AWS CLI v2 with the Managed Knowledge Base API, `jq`, and credentials from
an AWS CLI profile (`AWS_PROFILE`) or the standard environment variables
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN` for
temporary credentials. Run from the repo root after installing the package:

```sh
export AWS_REGION=us-east-1
export AWS_DEFAULT_REGION="$AWS_REGION"
export AWS_PAGER=""
account=$(aws sts get-caller-identity --query Account --output text)
pnpm --dir infra exec cdk bootstrap "aws://$account/$AWS_REGION"
pnpm --dir infra exec cdk deploy SubsidmRulesKnowledgeBase \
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
For production lookups, attach the output `AppRetrievePolicyArn` to the same
Vercel OIDC role used by Nova, set as `AWS_ROLE_ARN` in the app. Local app runs
without that setting and live eval runs use the AWS SDK default credentials chain.
Re-export into a fresh directory, sync, and start a new ingestion job
when the bundled SRD changes. The sync command targets only the dedicated
corpus bucket and removes objects absent from the new export.

### Permissions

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
  to `bedrock.amazonaws.com`.
- **Upload and sync:** The operator needs `s3:ListBucket` on the output corpus
  bucket, `s3:PutObject` and `s3:DeleteObject` on objects in that bucket, and
  `bedrock:StartIngestionJob` and `bedrock:GetIngestionJob` on the output KB.
- **Verify and run the app:** The caller needs `bedrock:Retrieve` on the
  output KB ARN. The KB service role itself needs only `s3:ListBucket` and
  `s3:GetObject` for the corpus bucket. The identity attaching
  `AppRetrievePolicyArn` to an app role needs `iam:AttachRolePolicy` on that
  role.

## Passage boundaries

The exporter writes one `.txt` object per bundled SRD passage, plus a sibling
`.txt.metadata.json` with `passage_id`, `title`, and `section`. It preserves
the bundled text and adds the title and heading path for search.

The current Managed KB creation guide lists “No chunking,” but AWS's Managed
KB overview lists only built-in and fixed-size chunking. This stack uses
Bedrock's default rather than relying on `NONE` before it can be verified.
One source object still represents one passage. The app adapter can request
extra results and deduplicate chunks by `passage_id` before applying its
limit; the retrieved text is never the source of a rule quote.
