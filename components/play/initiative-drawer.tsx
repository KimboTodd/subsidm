'use client';

import { useContext, useRef, useState, type FormEvent } from 'react';

import { CardLibraryContext } from '@/lib/cards/use-card-library';
import { addOtherCombatant, addPartyCombatant } from '@/lib/play/board';
import { rollInitiative, sortedCombatants } from '@/lib/play/initiative';
import type { Combatant } from '@/lib/play/types';
import { seedVitals } from '@/lib/play/vitals';

import { useBoard } from './board-provider';

const button =
  'rounded-md border px-2.5 py-1.5 hover:bg-muted disabled:opacity-50';
const field = 'min-w-0 rounded-md border bg-background px-2 py-1.5';

function readNumber(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === 'string' && value.trim() ? Number(value) : undefined;
}

export function InitiativeDrawer({
  random,
  chatOpen = false,
}: {
  random?: (sides: number) => number;
  chatOpen?: boolean;
}) {
  const { board, dispatch } = useBoard();
  const library = useContext(CardLibraryContext);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const combat = board?.combat;
  const rows = sortedCombatants(combat?.combatants ?? []);
  const cards = library?.cards.filter(card => card.kind === 'character') ?? [];
  const missingParty =
    board?.party.filter(
      member =>
        !rows.some(row => row.kind === 'party' && row.cardId === member.cardId),
    ) ?? [];
  const open = Boolean(combat && expanded);

  function close() {
    setExpanded(false);
    setError(null);
    trigger.current?.focus();
  }

  function roll(row: Combatant) {
    const source =
      row.kind === 'other'
        ? row
        : cards.find(card => card.id === row.cardId)?.data;
    if (source)
      dispatch({
        type: 'set-initiative',
        id: row.id,
        initiative: rollInitiative(source, random),
      });
  }

  function addOther(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const initiativeBonus = readNumber(data, 'bonus') ?? 0;
    const armorClass = readNumber(data, 'ac');
    const maxHp = readNumber(data, 'hp');
    if (!name) {
      setError('Enter a name for the monster or NPC.');
      return;
    }
    if (
      !Number.isSafeInteger(initiativeBonus) ||
      (armorClass !== undefined &&
        (!Number.isSafeInteger(armorClass) || armorClass < 1)) ||
      (maxHp !== undefined && (!Number.isSafeInteger(maxHp) || maxHp < 0))
    ) {
      setError('Enter whole numbers for the initiative bonus, AC, and max HP.');
      return;
    }
    dispatch(
      addOtherCombatant(name, {
        initiativeBonus,
        hidden: data.has('hidden'),
        vitals: seedVitals({ armorClass, maxHp }),
      }),
    );
    setError(null);
    form.reset();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={!board}
        aria-expanded={open}
        aria-controls="initiative-drawer"
        onClick={() => {
          if (!combat) dispatch({ type: 'start-combat' });
          setExpanded(true);
        }}
        className={`${button} text-sm`}
      >
        {combat ? 'Open initiative' : 'Start combat'}
      </button>
      <section
        id="initiative-drawer"
        hidden={!open}
        aria-label="Initiative drawer"
        className={`fixed inset-x-0 top-0 z-50 max-h-[65dvh] overflow-y-auto border-b bg-background text-foreground shadow-lg motion-safe:animate-in motion-safe:slide-in-from-top ${chatOpen ? 'sm:right-[min(60vw,42rem)]' : ''}`}
      >
        {open && combat && (
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-3 text-sm">
            <header className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-lg font-semibold">Initiative</h2>
              <output className="font-semibold">Round {combat.round}</output>
              <button
                type="button"
                className={button}
                disabled={!rows.length}
                onClick={() => dispatch({ type: 'previous-turn' })}
              >
                Previous turn
              </button>
              <button
                type="button"
                className={button}
                disabled={!rows.length}
                onClick={() => dispatch({ type: 'next-turn' })}
              >
                Next turn
              </button>
              <button type="button" className={button} onClick={close}>
                Collapse
              </button>
              <button
                type="button"
                className={`${button} text-destructive`}
                onClick={() => {
                  dispatch({ type: 'end-combat' });
                  close();
                }}
              >
                End combat
              </button>
            </header>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={button}
                disabled={!missingParty.length}
                onClick={() => {
                  for (const member of missingParty)
                    dispatch(addPartyCombatant(member.cardId));
                }}
              >
                Add party
              </button>
              <button
                type="button"
                className={button}
                disabled={!rows.some(row => row.initiative === null)}
                onClick={() => {
                  rows.filter(row => row.initiative === null).forEach(roll);
                }}
              >
                Roll all unrolled
              </button>
            </div>
            {rows.length ? (
              <ol aria-label="Combatants" className="space-y-2">
                {rows.map((row, index) => {
                  const card =
                    row.kind === 'party'
                      ? cards.find(card => card.id === row.cardId)
                      : null;
                  const name =
                    row.kind === 'other'
                      ? row.name
                      : (card?.data.name ?? 'Party member');
                  const vitals =
                    row.kind === 'other'
                      ? row.vitals
                      : board?.party.find(
                          member => member.cardId === row.cardId,
                        )?.vitals;
                  const active = row.id === combat.turn;
                  const tiedBefore =
                    row.initiative !== null &&
                    rows[index - 1]?.initiative === row.initiative;
                  const tiedAfter =
                    row.initiative !== null &&
                    rows[index + 1]?.initiative === row.initiative;
                  return (
                    <li
                      key={row.id}
                      aria-current={active ? 'step' : undefined}
                      className={`flex flex-wrap items-center gap-2 rounded-md border p-2 ${active ? 'border-primary bg-muted' : ''}`}
                    >
                      <div className="mr-auto min-w-24">
                        <p className="font-semibold break-words">
                          {name}
                          {active && (
                            <span className="ml-2 text-xs">Current turn</span>
                          )}
                        </p>
                        {vitals &&
                          (vitals.ac !== null || vitals.hp !== null) && (
                            <p className="text-xs text-muted-foreground">
                              {vitals.ac !== null && (
                                <span className="mr-2">AC {vitals.ac}</span>
                              )}
                              {vitals.hp && (
                                <span>
                                  HP {vitals.hp.current}/{vitals.hp.max}
                                </span>
                              )}
                            </p>
                          )}
                      </div>
                      <label className="flex items-center gap-1">
                        <span className="sr-only">Initiative for {name}</span>
                        <input
                          key={row.initiative ?? 'unrolled'}
                          type="number"
                          placeholder="—"
                          defaultValue={row.initiative ?? undefined}
                          className={`w-20 ${field}`}
                          onKeyDown={event => {
                            if (event.key === 'Enter')
                              event.currentTarget.blur();
                          }}
                          onBlur={({ currentTarget: input }) => {
                            const value = input.valueAsNumber;
                            if (
                              input.validity.badInput ||
                              (input.value && !Number.isSafeInteger(value))
                            ) {
                              input.value =
                                row.initiative === null
                                  ? ''
                                  : String(row.initiative);
                              return;
                            }
                            const initiative = input.value ? value : null;
                            if (initiative !== row.initiative)
                              dispatch({
                                type: 'set-initiative',
                                id: row.id,
                                initiative,
                              });
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={`Roll initiative for ${name}`}
                        className={button}
                        onClick={() => roll(row)}
                      >
                        Roll
                      </button>
                      {(tiedBefore || tiedAfter) && (
                        <>
                          <button
                            type="button"
                            aria-label={`Move ${name} up`}
                            disabled={!tiedBefore}
                            className={button}
                            onClick={() =>
                              dispatch({
                                type: 'reorder-tie',
                                id: row.id,
                                direction: -1,
                              })
                            }
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${name} down`}
                            disabled={!tiedAfter}
                            className={button}
                            onClick={() =>
                              dispatch({
                                type: 'reorder-tie',
                                id: row.id,
                                direction: 1,
                              })
                            }
                          >
                            Down
                          </button>
                        </>
                      )}
                      {row.kind === 'other' && (
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={row.hidden}
                            onChange={event =>
                              dispatch({
                                type: 'update-other-combatant',
                                id: row.id,
                                details: {
                                  hidden: event.currentTarget.checked,
                                },
                              })
                            }
                          />
                          Hidden
                        </label>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${name} from combat`}
                        className={button}
                        onClick={() =>
                          dispatch({ type: 'remove-combatant', id: row.id })
                        }
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-muted-foreground">No combatants yet.</p>
            )}
            <form
              className="flex flex-wrap items-end gap-2 border-t pt-3"
              onSubmit={addOther}
            >
              <label className="flex max-w-full flex-col gap-1">
                Monster or NPC
                <input name="name" required className={field} />
              </label>
              <label className="flex flex-col gap-1">
                Initiative bonus
                <input
                  name="bonus"
                  type="number"
                  defaultValue={0}
                  className={`w-24 ${field}`}
                />
              </label>
              <label className="flex flex-col gap-1">
                AC
                <input
                  name="ac"
                  type="number"
                  min={1}
                  className={`w-20 ${field}`}
                />
              </label>
              <label className="flex flex-col gap-1">
                Max HP
                <input
                  name="hp"
                  type="number"
                  min={0}
                  className={`w-20 ${field}`}
                />
              </label>
              <label className="flex items-center gap-1 self-end pb-2">
                <input name="hidden" type="checkbox" /> Hidden
              </label>
              <button type="submit" className={button}>
                Add combatant
              </button>
              {error && (
                <p role="alert" className="w-full text-destructive">
                  {error}
                </p>
              )}
            </form>
          </div>
        )}
      </section>
    </>
  );
}
