import { expect, it } from 'vitest';

import type { CardId } from '../cards/library';

import {
  addOtherCombatant,
  addPartyCombatant,
  boardReducer,
  type BoardAction,
} from './board';
import {
  BOARD_STORAGE_KEY,
  emptyBoard,
  parseBoard,
  pruneBoard,
  readBoard,
} from './schema';
import { seedVitals } from './vitals';

const empty = { version: 1, party: [], combat: null };
const cardId = 'saved-character' as CardId;

it('reads version one boards and resets unreadable versions or invalid vitals', () => {
  const vitals = {
    ...seedVitals({ maxHp: 7 }),
    conditions: ['blinded'],
    exhaustion: 5,
  };
  const board = { ...empty, party: [{ cardId, vitals }] };
  expect(parseBoard(board)).toEqual(board);
  expect(parseBoard({ ...board, version: 2 })).toEqual(empty);
  for (const invalid of [
    { ...vitals, exhaustion: 7 },
    { ...vitals, conditions: ['exhaustion'] },
    { ...vitals, hp: { current: 8, max: 7, temp: 0 } },
  ]) {
    expect(
      parseBoard({ ...board, party: [{ cardId, vitals: invalid }] }),
    ).toEqual(empty);
  }
});

it('reads stored party data and prunes party and initiative rows without a saved character', () => {
  const deleted = 'deleted-character' as CardId;
  const npc = 'saved-npc' as CardId;
  const other = addOtherCombatant('Goblin');
  const actions: BoardAction[] = [
    { type: 'add-party-member', cardId, card: { armorClass: 12, maxHp: 7 } },
    { type: 'add-party-member', cardId: deleted, card: {} },
    { type: 'add-party-member', cardId: npc, card: {} },
    { type: 'start-combat' },
    addPartyCombatant(deleted),
    addPartyCombatant(cardId),
    addPartyCombatant(npc),
    other,
    { type: 'next-turn' },
  ];
  const board = actions.reduce(boardReducer, emptyBoard());
  const loaded = readBoard(
    {
      getItem: key =>
        key === BOARD_STORAGE_KEY ? JSON.stringify(board) : null,
    },
  );
  expect(loaded).toEqual(board);
  const pruned = pruneBoard(loaded, [
    { id: cardId, kind: 'character' },
    { id: npc, kind: 'npc' },
  ]);

  expect(pruned.party).toEqual([
    { cardId, vitals: seedVitals({ armorClass: 12, maxHp: 7 }) },
  ]);
  expect(pruned.combat?.combatants).toEqual([
    board.combat?.combatants[1],
    board.combat?.combatants[3],
  ]);
  expect(pruned.combat?.turn).toBe(board.combat?.combatants[1].id);
});

it('resets a missing, malformed, or unavailable storage value', () => {
  expect(readBoard({ getItem: () => null })).toEqual(empty);
  expect(readBoard({ getItem: () => '{' })).toEqual(empty);
  expect(
    readBoard({
      getItem: () => {
        throw new Error('Unavailable');
      },
    }),
  ).toEqual(empty);
});
