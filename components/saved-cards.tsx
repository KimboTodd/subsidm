'use client';

import { useContext, useState } from 'react';
import { toast } from 'react-hot-toast';

import { Button } from '@/components/ui/button';
import { CardView } from '@/components/cards/card-view';
import { IconTrash } from '@/components/ui/icons';
import type { SavedCard } from '@/lib/cards/library';
import { cardTypes } from '@/lib/cards/registry';
import { CardLibraryContext } from '@/lib/cards/use-card-library';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

export function SavedCards() {
  const library = useContext(CardLibraryContext);
  const [selectedCard, setSelectedCard] = useState<SavedCard | null>(null);

  if (!library) {
    throw new Error('SavedCards requires a CardLibraryContext provider');
  }
  const { cards, status, retry, remove } = library;

  return (
    <>
      <section aria-label="Saved cards" className="space-y-4 px-3 py-4">
        <h2 className="text-sm font-semibold">Saved cards</h2>
        {status === 'loading' ? (
          <p className="text-sm text-muted-foreground" role="status">
            Checking my wall…
          </p>
        ) : status === 'error' ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-muted-foreground">
              Couldn't load saved cards.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        ) : cards.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing pinned to my wall yet.
          </p>
        ) : (
          cardTypes.map(({ kind, label }) => {
            const group = cards.filter(card => card.kind === kind);
            if (!group.length) {
              return null;
            }

            return (
              <div key={kind} className="space-y-1">
                <h3 className="px-2 text-xs font-medium text-muted-foreground">
                  {label}
                </h3>
                <ul className="space-y-1">
                  {group.map(card => (
                    <li
                      key={card.id}
                      className="flex items-center justify-between gap-1 rounded-md"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-w-0 flex-1 justify-start px-2"
                        onClick={() => setSelectedCard(card)}
                      >
                        <span className="truncate">{card.title}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground"
                        aria-label={`Delete ${card.title}`}
                        onClick={() => {
                          void remove(card.id).catch(() =>
                            toast.error('Could not delete the saved card.'),
                          );
                        }}
                      >
                        <IconTrash aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </section>
      <Dialog
        open={selectedCard !== null}
        onOpenChange={open => {
          if (!open) {
            setSelectedCard(null);
          }
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          {selectedCard && (
            <>
              <DialogTitle className="sr-only">
                {selectedCard.title}
              </DialogTitle>
              <CardView card={selectedCard} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
