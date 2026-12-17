import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

import type { CardData } from '../../lib/cards/registry';
import { SRD_URL } from '../../lib/rules/attribution';
import type { RulePassage } from '../../lib/rules/types';

import { MemoizedReactMarkdown } from '../markdown';

function Passage({ passage }: { passage: RulePassage }) {
  return (
    <>
      <p className="mb-2 text-xs text-muted-foreground">
        {passage.path.join(' › ')}
      </p>
      <MemoizedReactMarkdown
        className="prose prose-sm max-w-none overflow-x-auto dark:prose-invert"
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
      >
        {passage.text}
      </MemoizedReactMarkdown>
    </>
  );
}

export function RuleCard({ data }: { data: CardData<'rule'> }) {
  const [primary, ...related] = data.passages;

  return (
    <>
      <Passage passage={primary} />
      {related.map(passage => (
        <details key={passage.id} className="rounded-md border px-3 py-2">
          <summary className="cursor-pointer font-medium text-card-foreground">
            {passage.title}
          </summary>
          <div className="mt-2">
            <Passage passage={passage} />
          </div>
        </details>
      ))}
      <footer className="text-xs">
        <a className="underline underline-offset-4" href={SRD_URL}>
          SRD 5.2.1 · CC-BY-4.0
        </a>
      </footer>
    </>
  );
}
