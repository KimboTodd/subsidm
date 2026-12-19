import type { CardData } from '../cards/registry';

import type { ExhaustionLevel, SrdCondition, Vitals } from './types';

export function seedVitals(
  card?: Pick<CardData<'character'>, 'armorClass' | 'maxHp'>,
): Vitals {
  const max = card?.maxHp;
  return {
    hp: max === undefined ? null : { current: max, max, temp: 0 },
    ac: card?.armorClass ?? null,
    conditions: [],
    exhaustion: 0,
    concentrating: false,
  };
}

export function applyDamage(vitals: Vitals, amount: number): Vitals {
  const { hp } = vitals;
  if (!hp || !Number.isSafeInteger(amount) || amount <= 0) return vitals;

  const absorbed = Math.min(hp.temp, amount);
  return {
    ...vitals,
    hp: {
      ...hp,
      temp: hp.temp - absorbed,
      current: Math.max(0, hp.current - (amount - absorbed)),
    },
  };
}

export function applyHealing(vitals: Vitals, amount: number): Vitals {
  const { hp } = vitals;
  if (!hp || !Number.isSafeInteger(amount) || amount <= 0) return vitals;

  return {
    ...vitals,
    hp: { ...hp, current: hp.current + Math.min(amount, hp.max - hp.current) },
  };
}

export function toggleCondition(
  vitals: Vitals,
  condition: SrdCondition,
): Vitals {
  return {
    ...vitals,
    conditions: vitals.conditions.includes(condition)
      ? vitals.conditions.filter(active => active !== condition)
      : [...vitals.conditions, condition],
  };
}

export function setExhaustion(
  vitals: Vitals,
  exhaustion: ExhaustionLevel,
): Vitals {
  return { ...vitals, exhaustion };
}

export function toggleConcentration(vitals: Vitals): Vitals {
  return { ...vitals, concentrating: !vitals.concentrating };
}
