'use client';

import { useContext, useState } from 'react';
import { toast } from 'react-hot-toast';

import { CardLibraryContext } from '@/lib/cards/use-card-library';
import type { CardSource } from '@/lib/cards/library';
import type { Card } from '@/lib/cards/registry';
import { Button } from '@/components/ui/button';

export function SaveCardButton({
  card,
  source,
}: {
  card: Card;
  source: CardSource;
}) {
  const library = useContext(CardLibraryContext);
  const [pending, setPending] = useState(false);

  if (!library) {
    return null;
  }

  const { cards, save } = library;
  const saved = cards.some(
    savedCard => savedCard.source?.toolCallId === source.toolCallId,
  );

  async function handleSave() {
    setPending(true);
    try {
      await save(card, source);
    } catch {
      toast.error('Could not save the card.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={saved || pending}
      onClick={() => void handleSave()}
    >
      {saved ? 'Saved' : pending ? 'Saving…' : 'Save'}
    </Button>
  );
}
