import { z } from 'zod';

import type { CardId, SavedCard } from '../cards/library';

import { removeCombatants } from './initiative';
import { SRD_CONDITIONS, type Board, type Vitals } from './types';

const nonnegativeInt = z.int().nonnegative();
const cardIdSchema = z
  .string()
  .min(1)
  .transform(id => id as CardId);

export const vitalsSchema = z.object({
  hp: z
    .object({
      current: nonnegativeInt,
      max: nonnegativeInt,
      temp: nonnegativeInt,
    })
    .refine(hp => hp.current <= hp.max)
    .nullable(),
  ac: z.int().positive().nullable(),
  conditions: z.array(z.enum(SRD_CONDITIONS)),
  exhaustion: z.literal([0, 1, 2, 3, 4, 5, 6]),
  concentrating: z.boolean(),
}) satisfies z.ZodType<Vitals>;

const partyMemberSchema = z.object({
  cardId: cardIdSchema,
  vitals: vitalsSchema,
});

const combatantBase = z.object({
  id: z.uuid(),
  initiative: z.int().nullable(),
  order: nonnegativeInt,
});

const combatantSchema = z.discriminatedUnion('kind', [
  combatantBase.extend({ kind: z.literal('party'), cardId: cardIdSchema }),
  combatantBase.extend({
    kind: z.literal('other'),
    name: z.string().trim().min(1),
    initiativeBonus: z.int(),
    hidden: z.boolean(),
    vitals: vitalsSchema,
  }),
]);

export const boardSchema = z.object({
  version: z.literal(1),
  party: z.array(partyMemberSchema),
  combat: z
    .object({
      round: z.int().positive(),
      turn: z.uuid().nullable(),
      combatants: z.array(combatantSchema),
    })
    .nullable(),
}) satisfies z.ZodType<Board>;

export const BOARD_STORAGE_KEY = 'subsidm:play';

export function emptyBoard(): Board {
  return { version: 1, party: [], combat: null };
}

export function parseBoard(raw: unknown): Board {
  const parsed = boardSchema.safeParse(raw);
  return parsed.success ? parsed.data : emptyBoard();
}

export function loadBoard(
  storage: Pick<Storage, 'getItem'>,
  savedCards: readonly Pick<SavedCard, 'id' | 'kind'>[],
): Board {
  let board: Board;
  try {
    const serialized = storage.getItem(BOARD_STORAGE_KEY);
    board = parseBoard(serialized === null ? null : JSON.parse(serialized));
  } catch {
    return emptyBoard();
  }

  return pruneBoard(board, savedCards);
}

export function pruneBoard(
  board: Board,
  savedCards: readonly Pick<SavedCard, 'id' | 'kind'>[],
): Board {
  const knownCharacters = new Set(
    savedCards.filter(card => card.kind === 'character').map(card => card.id),
  );
  const party = board.party.filter(member =>
    knownCharacters.has(member.cardId),
  );
  const partyIds = new Set(party.map(member => member.cardId));
  const combat =
    board.combat &&
    removeCombatants(
      board.combat,
      row => row.kind === 'party' && !partyIds.has(row.cardId),
    );
  if (party.length === board.party.length && combat === board.combat)
    return board;
  return { ...board, party, combat };
}
