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

For deployment, corpus ingestion, permissions and live evaluation, see the [Rules Knowledge Base runbook](../docs/runbooks/rules-knowledge-base.md).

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
