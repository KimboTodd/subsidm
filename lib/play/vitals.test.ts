import { expect, it } from 'vitest';

import {
  applyDamage,
  applyHealing,
  seedVitals,
  setExhaustion,
  toggleConcentration,
  toggleCondition,
} from './vitals';

it('seeds each available vital without guessing missing card values', () => {
  expect(seedVitals()).toEqual({
    hp: null,
    ac: null,
    conditions: [],
    exhaustion: 0,
    concentrating: false,
  });
  expect(seedVitals({ armorClass: 13 }).hp).toBeNull();
  expect(seedVitals({ armorClass: 12, maxHp: 0 })).toMatchObject({
    hp: { current: 0, max: 0, temp: 0 },
    ac: 12,
  });
});

it('absorbs damage with temporary HP first and stops at zero', () => {
  const vitals = { ...seedVitals(), hp: { current: 7, max: 10, temp: 4 } };
  expect(applyDamage(vitals, 2).hp).toEqual({ current: 7, max: 10, temp: 2 });
  expect(applyDamage(vitals, 6).hp).toEqual({ current: 5, max: 10, temp: 0 });
  expect(applyDamage(vitals, 99).hp).toEqual({ current: 0, max: 10, temp: 0 });
});

it('heals current HP up to max without affecting temporary HP', () => {
  const vitals = { ...seedVitals(), hp: { current: 7, max: 10, temp: 4 } };
  expect(applyHealing(vitals, 1).hp).toEqual({ current: 8, max: 10, temp: 4 });
  expect(applyHealing(vitals, 99).hp).toEqual({
    current: 10,
    max: 10,
    temp: 4,
  });
  expect(applyHealing(vitals, -1)).toEqual(vitals);
  expect(applyDamage(vitals, -1)).toEqual(vitals);
  expect(applyHealing(seedVitals(), 5).hp).toBeNull();
  expect(applyDamage(seedVitals(), 5).hp).toBeNull();
});

it('keeps exhaustion and concentration independent of condition toggles', () => {
  const vitals = toggleConcentration(setExhaustion(seedVitals(), 6));
  const afflicted = toggleCondition(
    toggleCondition(vitals, 'prone'),
    'blinded',
  );
  expect(afflicted).toMatchObject({
    conditions: ['prone', 'blinded'],
    exhaustion: 6,
    concentrating: true,
  });
  expect(toggleCondition(afflicted, 'prone')).toMatchObject({
    conditions: ['blinded'],
    exhaustion: 6,
    concentrating: true,
  });
  expect(toggleConcentration(afflicted).concentrating).toBe(false);
});
