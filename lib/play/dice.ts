export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export interface DiceTerm {
  count: number;
  sides: number;
  keep?: { which: 'highest' | 'lowest'; count: number };
}

export interface DiceExpression {
  terms: DiceTerm[];
  modifier: number;
}

export interface RollResult {
  dice: { sides: number; value: number; kept: boolean; natural?: 1 | 20 }[];
  modifier: number;
  total: number;
}

export function parseDice(
  input: string,
): { ok: true; expression: DiceExpression } | { ok: false; error: string } {
  const source = input.trim();
  const terms: DiceTerm[] = [];
  let modifier = 0;
  const token = /([+-]?)\s*(?:(\d*)d(\d+)(?:k([hl])(\d+))?|(\d+))\s*/iy;
  const syntaxError = 'Enter a dice expression such as 2d6+3 or 4d6kh3.';

  if (!source) return { ok: false, error: syntaxError };

  while (token.lastIndex < source.length) {
    const start = token.lastIndex;
    const match = token.exec(source);
    if (!match || (start > 0 && !match[1])) {
      return { ok: false, error: syntaxError };
    }
    const [, sign, rawCount, rawSides, which, rawKeep, rawModifier] = match;
    if (rawModifier !== undefined) {
      const value = Number(rawModifier);
      modifier += sign === '-' ? -value : value;
      if (!Number.isSafeInteger(value) || !Number.isSafeInteger(modifier)) {
        return { ok: false, error: 'The modifier is too large.' };
      }
      continue;
    }

    if (sign === '-')
      return { ok: false, error: 'Only modifiers can be subtracted.' };
    const count = rawCount === '' ? 1 : Number(rawCount);
    const sides = Number(rawSides);
    if (count < 1 || count > 100 || sides < 2 || sides > 1000) {
      return { ok: false, error: 'Use 1–100 dice with 2–1000 sides per term.' };
    }

    const term: DiceTerm = { count, sides };
    if (which !== undefined) {
      const keepCount = Number(rawKeep);
      if (keepCount < 1 || keepCount > count) {
        return {
          ok: false,
          error: 'Keep at least one die and no more than you roll.',
        };
      }
      term.keep = {
        which: which.toLowerCase() === 'h' ? 'highest' : 'lowest',
        count: keepCount,
      };
    }
    terms.push(term);
  }

  return { ok: true, expression: { terms, modifier } };
}

export function canUseRollMode({ terms }: DiceExpression): boolean {
  return (
    terms.length === 1 &&
    terms[0].count === 1 &&
    terms[0].sides === 20 &&
    !terms[0].keep
  );
}

export function rollDice(
  expression: DiceExpression,
  mode: RollMode,
  random: (sides: number) => number,
): RollResult {
  const { terms, modifier } = expression;
  const useMode = mode !== 'normal' && canUseRollMode(expression);
  const dice = terms.flatMap(term => {
    const { sides } = term;
    const count = useMode ? 2 : term.count;
    const keep = useMode
      ? { which: mode === 'advantage' ? 'highest' : 'lowest', count: 1 }
      : term.keep;
    const values = Array.from({ length: count }, () => random(sides));
    const keptIndices = keep
      ? new Set(
          values
            .map((_, index) => index)
            .sort((a, b) =>
              keep.which === 'highest'
                ? values[b] - values[a]
                : values[a] - values[b],
            )
            .slice(0, keep.count),
        )
      : null;

    return values.map((value, index): RollResult['dice'][number] => {
      const kept = keptIndices === null || keptIndices.has(index);
      return kept && sides === 20 && (value === 1 || value === 20)
        ? { sides, value, kept, natural: value }
        : { sides, value, kept };
    });
  });

  return {
    dice,
    modifier,
    total: dice.reduce(
      (total, die) => total + (die.kept ? die.value : 0),
      modifier,
    ),
  };
}

export function randomDie(sides: number): number {
  if (!Number.isInteger(sides) || sides < 2 || sides > 1000) {
    throw new RangeError('Use 2–1000 sides.');
  }

  const range = 2 ** 32;
  const limit = range - (range % sides);
  const sample = new Uint32Array(1);
  do {
    crypto.getRandomValues(sample);
  } while (sample[0] >= limit);
  return (sample[0] % sides) + 1;
}
