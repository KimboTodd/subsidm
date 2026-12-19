'use client';

import { useId, useState } from 'react';

import {
  parseDice,
  randomDie,
  rollDice,
  type RollMode,
  type RollResult,
} from '@/lib/play/dice';

const quickDice = [4, 6, 8, 10, 12, 20, 100];
const modes = [
  { value: 'normal', label: 'Normal' },
  { value: 'advantage', label: 'Advantage' },
  { value: 'disadvantage', label: 'Disadvantage' },
] satisfies { value: RollMode; label: string }[];

const fieldClass = 'rounded-md border bg-background px-2 py-1.5';
const buttonClass = 'rounded-md border px-3 py-1.5 hover:bg-muted';

export function DiceRoller({
  random = randomDie,
}: {
  random?: (sides: number) => number;
}) {
  const id = useId();
  const [expression, setExpression] = useState('');
  const [modifier, setModifier] = useState('0');
  const [mode, setMode] = useState<RollMode>('normal');
  const [result, setResult] = useState<RollResult | null>(null);
  const [expressionError, setExpressionError] = useState<string | null>(null);
  const [modifierError, setModifierError] = useState(false);

  function quickRoll(sides: number) {
    const value = Number(modifier);
    if (!Number.isSafeInteger(value)) {
      setModifierError(true);
      return;
    }
    setResult(
      rollDice({ terms: [{ count: 1, sides }], modifier: value }, mode, random),
    );
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 space-y-4 rounded-xl border bg-card p-4 text-sm text-card-foreground"
    >
      <h2 id={`${id}-title`} className="text-lg font-semibold">
        Dice roller
      </h2>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <label className="grid gap-1">
          Quick dice modifier
          <input
            type="number"
            step="1"
            value={modifier}
            onChange={event => {
              setModifier(event.currentTarget.value);
              setModifierError(false);
            }}
            aria-invalid={modifierError || undefined}
            aria-describedby={
              modifierError ? `${id}-modifier-error` : undefined
            }
            className={`min-w-0 ${fieldClass}`}
          />
        </label>
        <label className="grid gap-1">
          Roll mode
          <select
            value={mode}
            onChange={event => {
              const selected = modes[event.currentTarget.selectedIndex];
              if (selected) setMode(selected.value);
            }}
            className={fieldClass}
          >
            {modes.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {modifierError && (
          <p
            id={`${id}-modifier-error`}
            role="alert"
            className="col-span-2 text-destructive"
          >
            Enter a whole-number modifier.
          </p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Advantage and disadvantage apply only to a single d20.
      </p>
      <div className="flex flex-wrap gap-2">
        {quickDice.map(sides => (
          <button
            type="button"
            key={sides}
            className={buttonClass}
            onClick={() => quickRoll(sides)}
          >
            d{sides}
          </button>
        ))}
      </div>
      <form
        className="space-y-2"
        onSubmit={event => {
          event.preventDefault();
          const parsed = parseDice(expression);
          if (!parsed.ok) {
            setExpressionError(parsed.error);
            return;
          }
          setExpressionError(null);
          setResult(rollDice(parsed.expression, mode, random));
        }}
      >
        <label className="block" htmlFor={`${id}-expression`}>
          Dice expression
        </label>
        <div className="flex gap-2">
          <input
            id={`${id}-expression`}
            value={expression}
            onChange={event => {
              setExpression(event.currentTarget.value);
              setExpressionError(null);
            }}
            placeholder="4d6kh3"
            aria-invalid={Boolean(expressionError) || undefined}
            aria-describedby={
              expressionError ? `${id}-expression-error` : undefined
            }
            className={`min-w-0 flex-1 ${fieldClass}`}
          />
          <button type="submit" className={buttonClass}>
            Roll
          </button>
        </div>
        {expressionError && (
          <p
            id={`${id}-expression-error`}
            role="alert"
            className="text-destructive"
          >
            {expressionError}
          </p>
        )}
      </form>
      {result && (
        <section aria-label="Last roll" className="space-y-2 border-t pt-3">
          <output className="block text-xl font-semibold">
            Total: {result.total}
          </output>
          <p>
            Modifier: {result.modifier > 0 ? '+' : ''}
            {result.modifier}
          </p>
          <ul aria-label="Dice" className="flex flex-wrap gap-1.5">
            {result.dice.map(({ sides, value, kept, natural }, index) => (
              <li
                key={index}
                className={`rounded border px-2 py-1 ${kept ? 'bg-muted' : 'border-dashed text-muted-foreground'}`}
              >
                d{sides}: {value} ({kept ? 'kept' : 'dropped'})
                {natural && <strong className="ml-1">Natural {natural}</strong>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
