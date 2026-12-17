'use client';

import { Button } from '@/components/ui/button';
import { IconCheck, IconCopy } from '@/components/ui/icons';
import { cardToText, type Card } from '@/lib/cards/registry';
import { useCopyToClipboard } from '@/lib/hooks/use-copy-to-clipboard';

export function CopyCardButton({ card }: { card: Card }) {
  const { isCopied, copyToClipboard } = useCopyToClipboard({ timeout: 2000 });

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-7 text-muted-foreground hover:text-foreground"
      onClick={() => copyToClipboard(cardToText(card))}
    >
      {isCopied ? <IconCheck /> : <IconCopy />}
      <span className="sr-only">Copy card</span>
    </Button>
  );
}
