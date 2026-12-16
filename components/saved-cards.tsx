'use client';

import { useContext } from 'react';
import { toast } from 'react-hot-toast';

import { Button } from '@/components/ui/button';
import { IconTrash } from '@/components/ui/icons';
import type { SavedCard } from '@/lib/cards/library';
import { cardTypes } from '@/lib/cards/registry';
import { CardLibraryContext } from '@/lib/cards/use-card-library';

export function SavedCards({ onOpen }: { onOpen?: (card: SavedCard) => void }) {
  const library = useContext(CardLibraryContext);
  if (!library) {
    throw new Error('SavedCards requires a CardLibraryContext provider');
  }
  const { cards, status, remove } = library;

  return (
    <section aria-label="Saved cards" className="space-y-4 px-3 py-4">
      <h2 className="text-sm font-semibold">Saved cards</h2>
      {status === 'loading' ? (
        <p className="text-sm text-muted-foreground" role="status">
          Checking my wall…
        </p>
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
                    {onOpen ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-w-0 flex-1 justify-start px-2"
                        onClick={() => onOpen(card)}
                      >
                        <span className="truncate">{card.title}</span>
                      </Button>
                    ) : (
                      <span className="truncate px-2 text-sm">
                        {card.title}
                      </span>
                    )}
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
  );
}
