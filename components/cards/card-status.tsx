import type { ParsedCard } from '@/lib/cards/registry';

export function FallbackCard({
  result,
}: {
  result: Extract<ParsedCard, { ok: false }>;
}) {
  let raw: string | undefined;
  try {
    raw = JSON.stringify(result.raw, null, 2);
  } catch {
    raw = '[Not serializable as JSON]';
  }

  return (
    <div className="space-y-2 rounded-xl border bg-card p-4 text-sm wrap-anywhere text-card-foreground">
      <p>My ink smudged; I can&apos;t read this {result.kind ?? 'old'} card.</p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">Raw card data</summary>
        <pre className="mt-2 rounded-md bg-muted p-2 whitespace-pre-wrap">
          {raw ?? 'No JSON data'}
        </pre>
      </details>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div
      role="status"
      className="space-y-2 rounded-xl border bg-card p-4 text-sm text-muted-foreground"
    >
      <p>I&apos;m still inking this card…</p>
      <div aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
        <div className="h-3 w-2/5 rounded bg-muted" />
        <div className="h-3 w-3/4 rounded bg-muted" />
      </div>
    </div>
  );
}

export function CardError({ errorText }: { errorText: string }) {
  return (
    <div className="space-y-1 rounded-xl border bg-card p-4 text-sm wrap-anywhere text-card-foreground">
      <p>Oh, bother. I couldn&apos;t finish this card.</p>
      <p className="text-xs text-muted-foreground">{errorText}</p>
    </div>
  );
}
