import type { CardData } from '../cards/registry';

import { randomDie } from './dice';
import type { Combat, Combatant } from './types';

export function sortedCombatants(
  combatants: readonly Combatant[],
): Combatant[] {
  return [...combatants].sort((a, b) => {
    if (a.initiative === b.initiative) return a.order - b.order;
    if (a.initiative === null) return 1;
    if (b.initiative === null) return -1;
    return b.initiative - a.initiative;
  });
}

export function rollInitiative(
  source:
    | Pick<CardData<'character'>, 'abilities'>
    | { initiativeBonus: number },
  random: (sides: number) => number = randomDie,
): number {
  const bonus =
    'abilities' in source
      ? Math.floor((source.abilities.dexterity - 10) / 2)
      : source.initiativeBonus;
  return random(20) + bonus;
}

export function reorderTie(
  combat: Combat,
  id: string,
  direction: -1 | 1,
): Combat {
  const combatants = sortedCombatants(combat.combatants);
  const index = combatants.findIndex(row => row.id === id);
  const row = combatants[index];
  const neighbor = combatants[index + direction];
  if (
    !row ||
    !neighbor ||
    row.initiative === null ||
    row.initiative !== neighbor.initiative
  ) {
    return combat;
  }

  combatants[index] = neighbor;
  combatants[index + direction] = row;
  return {
    ...combat,
    combatants: combatants.map((combatant, order) => ({ ...combatant, order })),
  };
}

export function moveTurn(combat: Combat, direction: -1 | 1): Combat {
  const combatants = sortedCombatants(combat.combatants);
  if (combatants.length === 0) return combat;

  const current = combatants.findIndex(row => row.id === combat.turn);
  if (current === -1) return { ...combat, turn: combatants[0].id };

  const next = current + direction;
  if (next < 0 && combat.round === 1) return combat;
  if (next < 0) {
    return {
      ...combat,
      round: combat.round - 1,
      turn: combatants[combatants.length - 1].id,
    };
  }
  if (next >= combatants.length) {
    return { ...combat, round: combat.round + 1, turn: combatants[0].id };
  }
  return { ...combat, turn: combatants[next].id };
}

export function removeCombatants(
  combat: Combat,
  remove: (combatant: Combatant) => boolean,
): Combat {
  const ordered = sortedCombatants(combat.combatants);
  const combatants = ordered.filter(row => !remove(row));
  if (combatants.length === ordered.length) return combat;
  if (combat.turn === null || combatants.some(row => row.id === combat.turn)) {
    return { ...combat, combatants };
  }

  const index = ordered.findIndex(row => row.id === combat.turn);
  const remaining = new Set(combatants.map(row => row.id));
  const successor = ordered.slice(index + 1).find(row => remaining.has(row.id));
  return {
    ...combat,
    combatants,
    round:
      index >= 0 && !successor && combatants.length > 0
        ? combat.round + 1
        : combat.round,
    turn: successor?.id ?? combatants[0]?.id ?? null,
  };
}
