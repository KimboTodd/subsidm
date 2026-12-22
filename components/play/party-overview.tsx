'use client';

import { useContext } from 'react';

import { IconSpinner } from '@/components/ui/icons';
import { CardLibraryContext } from '@/lib/cards/use-card-library';

import { useBoard } from './board-provider';
import { CharacterSummary } from './character-summary';

export function PartyOverview() {
  const library = useContext(CardLibraryContext);
  const { board, dispatch } = useBoard();
  const characters =
    library?.cards.filter(card => card.kind === 'character') ?? [];
  const available = characters.filter(
    card => !board?.party.some(member => member.cardId === card.id),
  );

  return (
    <section aria-label="Party overview" className="min-w-0 flex-1 space-y-4">
      <h2 className="text-lg font-semibold">Party overview</h2>
      {!board ? (
        <output className="flex items-center gap-2 text-sm text-muted-foreground">
          <IconSpinner
            aria-hidden="true"
            className="motion-reduce:animate-none"
          />
          Loading party…
        </output>
      ) : (
        <>
          {available.length > 0 && (
            <form
              className="flex flex-wrap items-end gap-2 text-sm"
              onSubmit={event => {
                event.preventDefault();
                const form = event.currentTarget;
                const id = new FormData(form).get('character');
                const card = available.find(card => card.id === id);
                if (!card) return;
                dispatch({
                  type: 'add-party-member',
                  cardId: card.id,
                  card: card.data,
                });
                form.reset();
              }}
            >
              <label className="flex min-w-0 flex-col gap-1">
                Saved character
                <select
                  name="character"
                  defaultValue=""
                  required
                  className="max-w-full rounded-md border bg-background px-2 py-1.5"
                >
                  <option value="" disabled>
                    Choose a character
                  </option>
                  {available.map(card => (
                    <option key={card.id} value={card.id}>
                      {card.data.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="rounded-md border px-3 py-1.5 hover:bg-muted"
              >
                Add to party
              </button>
            </form>
          )}
          {!board.party.length && (
            <p className="text-sm text-muted-foreground">
              {available.length
                ? 'No party members yet.'
                : 'Save a character card in Prep to start your party.'}
            </p>
          )}
          <div className="space-y-3">
            {board.party.map(({ cardId, vitals }) => {
              const card = characters.find(card => card.id === cardId);
              if (!card) return null;
              return (
                <CharacterSummary
                  key={cardId}
                  card={card}
                  vitals={vitals}
                  onVitalsChange={vitals =>
                    dispatch({ type: 'set-party-vitals', cardId, vitals })
                  }
                  actions={
                    <button
                      type="button"
                      aria-label={`Remove ${card.data.name} from party`}
                      onClick={() =>
                        dispatch({ type: 'remove-party-member', cardId })
                      }
                      className="rounded-md border px-2 py-1 text-sm hover:bg-muted"
                    >
                      Remove
                    </button>
                  }
                />
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
