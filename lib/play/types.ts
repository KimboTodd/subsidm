import type { CardId } from '../cards/library';

export const SRD_CONDITIONS = [
  'blinded',
  'charmed',
  'deafened',
  'frightened',
  'grappled',
  'incapacitated',
  'invisible',
  'paralyzed',
  'petrified',
  'poisoned',
  'prone',
  'restrained',
  'stunned',
  'unconscious',
] as const;

export type SrdCondition = (typeof SRD_CONDITIONS)[number];
export type ExhaustionLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Vitals {
  hp: { current: number; max: number; temp: number } | null;
  ac: number | null;
  conditions: SrdCondition[];
  exhaustion: ExhaustionLevel;
  concentrating: boolean;
}

export interface PartyMember {
  cardId: CardId;
  vitals: Vitals;
}

interface CombatantBase {
  id: string;
  initiative: number | null;
  order: number;
}

export type Combatant =
  | (CombatantBase & { kind: 'party'; cardId: CardId })
  | (CombatantBase & {
      kind: 'other';
      name: string;
      initiativeBonus: number;
      hidden: boolean;
      vitals: Vitals;
    });

export interface Combat {
  round: number;
  turn: string | null;
  combatants: Combatant[];
}

export interface Board {
  version: 1;
  party: PartyMember[];
  combat: Combat | null;
}
