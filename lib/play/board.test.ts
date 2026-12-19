import { expect, it } from 'vitest';

import { cardFixtures } from '../cards/fixtures';
import type { CardId } from '../cards/library';

import {
  addOtherCombatant,
  addPartyCombatant,
  boardReducer,
  type BoardAction,
} from './board';
import { rollInitiative, sortedCombatants } from './initiative';
import { emptyBoard } from './schema';
import type { Board } from './types';
import { applyDamage } from './vitals';

const cardId = 'saved-character' as CardId;

function apply(board: Board, ...actions: BoardAction[]) {
  return actions.reduce(boardReducer, board);
}

function activeCombat(board: Board) {
  if (!board.combat) throw new Error('Expected active combat');
  return board.combat;
}

function combatWith(...names: string[]) {
  return apply(
    emptyBoard(),
    { type: 'start-combat' },
    ...names.map(name => addOtherCombatant(name)),
  );
}

it('sorts high to low, moves tied rows only, and leaves unset rolls last', () => {
  const board = combatWith('Goblin', 'Bandit', 'Wolf', 'Owl');
  const [goblin, bandit, wolf, owl] = activeCombat(board).combatants;
  const withInitiative = apply(
    board,
    { type: 'set-initiative', id: goblin.id, initiative: -1 },
    { type: 'set-initiative', id: bandit.id, initiative: 12 },
    { type: 'set-initiative', id: wolf.id, initiative: 12 },
  );
  const ids = (state: Board) =>
    sortedCombatants(activeCombat(state).combatants).map(row => row.id);
  expect(ids(withInitiative)).toEqual([bandit.id, wolf.id, goblin.id, owl.id]);

  const reordered = apply(
    withInitiative,
    { type: 'reorder-tie', id: goblin.id, direction: -1 },
    { type: 'reorder-tie', id: wolf.id, direction: -1 },
  );
  expect(ids(reordered)).toEqual([wolf.id, bandit.id, goblin.id, owl.id]);
  expect(
    ids(apply(reordered, { type: 'reorder-tie', id: wolf.id, direction: 1 })),
  ).toEqual([bandit.id, wolf.id, goblin.id, owl.id]);
});

it('wraps forward and backward by round without going below round one', () => {
  const board = combatWith('Goblin', 'Bandit');
  const [first, last] = activeCombat(board).combatants;
  const next = { type: 'next-turn' } as const;
  const previous = { type: 'previous-turn' } as const;
  const started = apply(board, next);
  expect(started.combat).toMatchObject({ round: 1, turn: first.id });
  expect(apply(started, previous).combat).toMatchObject({
    round: 1,
    turn: first.id,
  });
  const wrapped = apply(started, next, next);
  expect(wrapped.combat).toMatchObject({ round: 2, turn: first.id });
  expect(apply(wrapped, previous).combat).toMatchObject({
    round: 1,
    turn: last.id,
  });
  expect(apply(combatWith(), next, previous).combat).toMatchObject({
    round: 1,
    turn: null,
  });
});

it('preserves the active turn when other rows are added, moved, or removed', () => {
  const board = combatWith('Goblin', 'Bandit', 'Wolf');
  const [goblin, bandit, wolf] = activeCombat(board).combatants;
  const added = apply(
    board,
    { type: 'next-turn' },
    { type: 'next-turn' },
    addOtherCombatant('Owl'),
  );
  const owl = activeCombat(added).combatants[3];
  const edited = apply(
    added,
    { type: 'set-initiative', id: owl.id, initiative: 15 },
    { type: 'remove-combatant', id: goblin.id },
  );
  expect(edited.combat).toMatchObject({ round: 1, turn: bandit.id });
  expect(
    apply(edited, { type: 'remove-combatant', id: bandit.id }).combat,
  ).toMatchObject({ round: 1, turn: wolf.id });
});

it('starts the next round when the last active combatant is removed', () => {
  const board = combatWith('Goblin', 'Bandit');
  const [first, last] = activeCombat(board).combatants;
  const active = apply(board, { type: 'next-turn' }, { type: 'next-turn' });
  expect(active.combat?.turn).toBe(last.id);
  const wrapped = apply(active, { type: 'remove-combatant', id: last.id });
  expect(wrapped.combat).toMatchObject({ round: 2, turn: first.id });
  expect(
    apply(wrapped, { type: 'remove-combatant', id: first.id }).combat,
  ).toMatchObject({ round: 2, turn: null, combatants: [] });
});

it('ends combat without discarding party damage or keeping other combatants', () => {
  const board = apply(
    emptyBoard(),
    { type: 'add-party-member', cardId, card: cardFixtures.character },
    { type: 'start-combat' },
    addPartyCombatant(cardId),
    addOtherCombatant('Goblin'),
  );
  const [character, goblin] = activeCombat(board).combatants;
  expect(character).toMatchObject({ kind: 'party', cardId });
  expect(character).not.toHaveProperty('vitals');
  const edited = apply(
    board,
    {
      type: 'set-party-vitals',
      cardId,
      vitals: applyDamage(board.party[0].vitals, 3),
    },
    {
      type: 'update-other-combatant',
      id: goblin.id,
      details: { hidden: true },
    },
  );
  expect(activeCombat(edited).combatants[1]).toMatchObject({
    name: 'Goblin',
    hidden: true,
  });
  const ended = apply(edited, { type: 'end-combat' });
  expect(ended).toMatchObject({
    combat: null,
    party: [
      { cardId, vitals: { hp: { current: 4, max: 7, temp: 0 }, ac: 12 } },
    ],
  });
  expect(apply(ended, { type: 'start-combat' }).combat?.combatants).toEqual([]);
});

it('rolls a d20 plus the card’s Dexterity modifier or the other combatant’s bonus', () => {
  const d20 = (sides: number) => {
    expect(sides).toBe(20);
    return 13;
  };
  expect(rollInitiative(cardFixtures.character, d20)).toBe(15);
  expect(rollInitiative({ initiativeBonus: -2 }, d20)).toBe(11);
});
