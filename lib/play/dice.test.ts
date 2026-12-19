import { describe, expect, it, vi } from 'vitest';

import { parseDice, randomDie, rollDice, type RollMode } from './dice';

function roll(input: string, rolls: number[], mode: RollMode = 'normal') {
  const result = parseDice(input);
  if (!result.ok) throw new Error(result.error);

  return rollDice(result.expression, mode, () => {
    const value = rolls.shift();
    if (value === undefined) throw new Error('Too many rolls');
    return value;
  });
}

describe('dice expressions', () => {
  it('parses sums of dice and signed modifiers', () => {
    expect(parseDice(' 4D6kh3 + 3d8kl2 + 2d10 + 5 - 2 ')).toEqual({
      ok: true,
      expression: {
        terms: [
          { count: 4, sides: 6, keep: { which: 'highest', count: 3 } },
          { count: 3, sides: 8, keep: { which: 'lowest', count: 2 } },
          { count: 2, sides: 10 },
        ],
        modifier: 3,
      },
    });
  });

  it.each(['1d2', '100d1000', '-2+5'])('accepts %s', input => {
    expect(parseDice(input)).toMatchObject({ ok: true });
  });

  it.each([
    ['d20', '1d20'],
    ['d6+2', '1d6+2'],
    ['d20kh1', '1d20kh1'],
  ])('treats %s as %s', (implicit, explicit) => {
    const expected = parseDice(explicit);
    expect(expected).toMatchObject({ ok: true });
    expect(parseDice(implicit)).toEqual(expected);
  });

  it.each([
    '',
    '2d6 3',
    '2d6+',
    '2d6x2',
    '1.5',
    '2d6-1d4',
    '0d6',
    '101d6',
    '1d1',
    '1d1001',
    '4d6kh0',
    '4d6kl5',
    '9007199254740992',
  ])('rejects %j with an error', input => {
    expect(parseDice(input)).toEqual({ ok: false, error: expect.any(String) });
  });

  it('totals only kept dice, once per term, without changing roll order', () => {
    expect(roll('4d6kh2+3d8kl2-2', [2, 6, 2, 5, 1, 7, 1])).toEqual({
      dice: [
        { sides: 6, value: 2, kept: false },
        { sides: 6, value: 6, kept: true },
        { sides: 6, value: 2, kept: false },
        { sides: 6, value: 5, kept: true },
        { sides: 8, value: 1, kept: true },
        { sides: 8, value: 7, kept: false },
        { sides: 8, value: 1, kept: true },
      ],
      modifier: -2,
      total: 11,
    });
  });

  it('keeps the higher d20 under advantage and marks only the kept natural', () => {
    expect(roll('1d20+3', [1, 20], 'advantage')).toEqual({
      dice: [
        { sides: 20, value: 1, kept: false },
        { sides: 20, value: 20, kept: true, natural: 20 },
      ],
      modifier: 3,
      total: 23,
    });
  });

  it('keeps the lower d20 under disadvantage', () => {
    expect(roll('1d20+5', [20, 1], 'disadvantage')).toEqual({
      dice: [
        { sides: 20, value: 20, kept: false },
        { sides: 20, value: 1, kept: true, natural: 1 },
      ],
      modifier: 5,
      total: 6,
    });
  });

  it('does not apply advantage outside a single d20 roll', () => {
    expect(roll('1d20+1d100', [13, 20], 'advantage')).toEqual({
      dice: [
        { sides: 20, value: 13, kept: true },
        { sides: 100, value: 20, kept: true },
      ],
      modifier: 0,
      total: 33,
    });
    expect(roll('2d20', [13, 9], 'advantage').total).toBe(22);
  });

  it('rejects a random sample outside the evenly divisible range', () => {
    const getRandomValues = vi
      .spyOn(crypto, 'getRandomValues')
      .mockImplementationOnce(array => {
        (array as Uint32Array)[0] = 2 ** 32 - 1;
        return array;
      })
      .mockImplementationOnce(array => {
        (array as Uint32Array)[0] = 5;
        return array;
      });
    try {
      expect(randomDie(6)).toBe(6);
    } finally {
      getRandomValues.mockRestore();
    }
  });
});
