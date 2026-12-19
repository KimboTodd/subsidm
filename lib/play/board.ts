import type { CardId } from '../cards/library';
import type { CardData } from '../cards/registry';

import { moveTurn, removeCombatants, reorderTie } from './initiative';
import type { Board, Combat, Combatant, Vitals } from './types';
import { seedVitals } from './vitals';

type Other = Extract<Combatant, { kind: 'other' }>;
type OtherDetails = Pick<
  Other,
  'name' | 'initiativeBonus' | 'hidden' | 'vitals'
>;

export type BoardAction =
  | {
      type: 'add-party-member';
      cardId: CardId;
      card: Pick<CardData<'character'>, 'armorClass' | 'maxHp'>;
    }
  | { type: 'remove-party-member'; cardId: CardId }
  | { type: 'set-party-vitals'; cardId: CardId; vitals: Vitals }
  | { type: 'start-combat' }
  | { type: 'end-combat' }
  | { type: 'add-party-combatant'; id: string; cardId: CardId }
  | {
      type: 'add-other-combatant';
      id: string;
      name: string;
      details?: Partial<Omit<OtherDetails, 'name'>>;
    }
  | {
      type: 'update-other-combatant';
      id: string;
      details: Partial<OtherDetails>;
    }
  | { type: 'remove-combatant'; id: string }
  | { type: 'set-initiative'; id: string; initiative: number | null }
  | { type: 'reorder-tie'; id: string; direction: -1 | 1 }
  | { type: 'next-turn' | 'previous-turn' };

export function addPartyCombatant(cardId: CardId): BoardAction {
  return { type: 'add-party-combatant', id: crypto.randomUUID(), cardId };
}

export function addOtherCombatant(
  name: string,
  details?: Partial<Omit<OtherDetails, 'name'>>,
): BoardAction {
  return {
    type: 'add-other-combatant',
    id: crypto.randomUUID(),
    name,
    details,
  };
}

function nextOrder(combat: Combat): number {
  return combat.combatants.reduce(
    (next, row) => Math.max(next, row.order + 1),
    0,
  );
}

type CombatAction = Exclude<
  BoardAction,
  {
    type:
      | 'add-party-member'
      | 'remove-party-member'
      | 'set-party-vitals'
      | 'start-combat'
      | 'end-combat';
  }
>;

function reduceCombat(
  combat: Combat,
  action: CombatAction,
  party: Board['party'],
): Combat {
  switch (action.type) {
    case 'add-party-combatant': {
      const { cardId } = action;
      if (
        !party.some(member => member.cardId === cardId) ||
        combat.combatants.some(
          row => row.kind === 'party' && row.cardId === cardId,
        )
      )
        return combat;
      return {
        ...combat,
        combatants: [
          ...combat.combatants,
          {
            kind: 'party',
            cardId,
            id: action.id,
            initiative: null,
            order: nextOrder(combat),
          },
        ],
      };
    }
    case 'add-other-combatant': {
      const name = action.name.trim();
      const initiativeBonus = action.details?.initiativeBonus ?? 0;
      if (!name || !Number.isSafeInteger(initiativeBonus)) return combat;
      return {
        ...combat,
        combatants: [
          ...combat.combatants,
          {
            kind: 'other',
            name,
            id: action.id,
            initiative: null,
            order: nextOrder(combat),
            initiativeBonus,
            hidden: action.details?.hidden ?? false,
            vitals: action.details?.vitals ?? seedVitals(),
          },
        ],
      };
    }
    case 'update-other-combatant': {
      const name = action.details.name?.trim();
      if (
        name === '' ||
        (action.details.initiativeBonus !== undefined &&
          !Number.isSafeInteger(action.details.initiativeBonus))
      )
        return combat;
      return {
        ...combat,
        combatants: combat.combatants.map(row =>
          row.kind === 'other' && row.id === action.id
            ? { ...row, ...action.details, name: name ?? row.name }
            : row,
        ),
      };
    }
    case 'remove-combatant':
      return removeCombatants(combat, row => row.id === action.id);
    case 'set-initiative':
      if (
        action.initiative !== null &&
        !Number.isSafeInteger(action.initiative)
      )
        return combat;
      return {
        ...combat,
        combatants: combat.combatants.map(row =>
          row.id === action.id
            ? { ...row, initiative: action.initiative }
            : row,
        ),
      };
    case 'reorder-tie':
      return reorderTie(combat, action.id, action.direction);
    case 'next-turn':
      return moveTurn(combat, 1);
    case 'previous-turn':
      return moveTurn(combat, -1);
  }
}

export function boardReducer(board: Board, action: BoardAction): Board {
  switch (action.type) {
    case 'add-party-member':
      if (board.party.some(member => member.cardId === action.cardId))
        return board;
      return {
        ...board,
        party: [
          ...board.party,
          { cardId: action.cardId, vitals: seedVitals(action.card) },
        ],
      };
    case 'remove-party-member':
      return {
        ...board,
        party: board.party.filter(member => member.cardId !== action.cardId),
        combat:
          board.combat &&
          removeCombatants(
            board.combat,
            row => row.kind === 'party' && row.cardId === action.cardId,
          ),
      };
    case 'set-party-vitals':
      return {
        ...board,
        party: board.party.map(member =>
          member.cardId === action.cardId
            ? { ...member, vitals: action.vitals }
            : member,
        ),
      };
    case 'start-combat':
      return board.combat
        ? board
        : {
            ...board,
            combat: {
              round: 1,
              turn: null,
              combatants: [],
            },
          };
    case 'end-combat':
      return { ...board, combat: null };
    default:
      return board.combat
        ? { ...board, combat: reduceCombat(board.combat, action, board.party) }
        : board;
  }
}
