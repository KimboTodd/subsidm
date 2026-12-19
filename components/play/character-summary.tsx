'use client';

import { useId, useRef, useState, type ReactNode } from 'react';

import { CardView } from '@/components/cards/card-view';
import type { Card } from '@/lib/cards/registry';
import { SRD_CONDITIONS, type Vitals } from '@/lib/play/types';
import {
  applyDamage,
  applyHealing,
  setExhaustion,
  toggleConcentration,
  toggleCondition,
} from '@/lib/play/vitals';

const fieldClass = 'w-20 rounded-md border bg-background px-2 py-1';
const buttonClass = 'rounded-md border px-2 py-1 hover:bg-muted';
const exhaustionLevels = [0, 1, 2, 3, 4, 5, 6] as const;

function NumberField({
  label,
  value,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  onChange,
}: {
  label: string;
  value: number | undefined;
  min?: number;
  max?: number;
  onChange(value: number): void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        key={value}
        type="number"
        min={min}
        max={max}
        defaultValue={value}
        placeholder="—"
        className={fieldClass}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        onBlur={({ currentTarget: input }) => {
          const next = input.valueAsNumber;
          if (!Number.isSafeInteger(next) || next < min || next > max) {
            input.value = value === undefined ? '' : String(value);
          } else if (next !== value) {
            onChange(next);
          }
        }}
      />
    </label>
  );
}

export function CharacterSummary({
  card,
  vitals,
  onVitalsChange,
  actions,
}: {
  card: Extract<Card, { kind: 'character' }>;
  vitals: Vitals;
  onVitalsChange(vitals: Vitals): void;
  actions?: ReactNode;
}) {
  const detailsId = useId();
  const amount = useRef<HTMLInputElement>(null);
  const [showCard, setShowCard] = useState(false);
  const { data } = card;
  const { hp } = vitals;

  function changeHp(operation: typeof applyDamage) {
    const input = amount.current;
    if (!input || !input.reportValidity()) return;
    const next = operation(vitals, input.valueAsNumber);
    if (next !== vitals) {
      onVitalsChange(next);
      input.value = '';
    }
  }

  return (
    <article className="min-w-0 space-y-3 rounded-xl border bg-card p-4 text-card-foreground">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">
            <button
              type="button"
              aria-expanded={showCard}
              aria-controls={detailsId}
              onClick={() => setShowCard(!showCard)}
              className="text-left underline-offset-4 hover:underline"
            >
              {data.name}
            </button>
          </h3>
          <p className="text-sm text-muted-foreground">
            Level {data.level} · {data.species} · {data.class}
          </p>
        </div>
        {actions}
      </header>
      <div id={detailsId} hidden={!showCard}>
        {showCard && <CardView card={card} />}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {data.armorClass === undefined ? (
          <NumberField
            label="AC"
            min={1}
            value={vitals.ac ?? undefined}
            onChange={ac => onVitalsChange({ ...vitals, ac })}
          />
        ) : (
          <p className="pb-1 text-sm">AC {vitals.ac ?? '—'}</p>
        )}
        {hp && (
          <>
            <NumberField
              label="Current HP"
              value={hp.current}
              max={hp.max}
              onChange={current =>
                onVitalsChange({ ...vitals, hp: { ...hp, current } })
              }
            />
            <NumberField
              label="Temp HP"
              value={hp.temp}
              onChange={temp =>
                onVitalsChange({ ...vitals, hp: { ...hp, temp } })
              }
            />
          </>
        )}
        <NumberField
          label="Max HP"
          value={hp?.max}
          onChange={max =>
            onVitalsChange({
              ...vitals,
              hp: {
                max,
                current: hp ? Math.min(hp.current, max) : max,
                temp: hp?.temp ?? 0,
              },
            })
          }
        />
      </div>
      {hp && (
        <form
          className="flex flex-wrap items-end gap-2 text-sm"
          onSubmit={event => {
            event.preventDefault();
            changeHp(applyDamage);
          }}
        >
          <label className="flex flex-col gap-1">
            HP amount
            <input
              ref={amount}
              type="number"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              required
              className={fieldClass}
            />
          </label>
          <button type="submit" className={buttonClass}>
            Damage
          </button>
          <button
            type="button"
            className={buttonClass}
            onClick={() => changeHp(applyHealing)}
          >
            Heal
          </button>
        </form>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer">
          Conditions:{' '}
          <span className="capitalize">
            {vitals.conditions.join(', ') || 'None'}
          </span>
        </summary>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
          {SRD_CONDITIONS.map(condition => (
            <label
              key={condition}
              className="flex items-center gap-1 capitalize"
            >
              <input
                type="checkbox"
                checked={vitals.conditions.includes(condition)}
                onChange={() =>
                  onVitalsChange(toggleCondition(vitals, condition))
                }
              />
              {condition}
            </label>
          ))}
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Exhaustion
          <select
            value={vitals.exhaustion}
            onChange={event => {
              const level = exhaustionLevels[event.currentTarget.selectedIndex];
              if (level !== undefined)
                onVitalsChange(setExhaustion(vitals, level));
            }}
            className="rounded-md border bg-background px-2 py-1"
          >
            {exhaustionLevels.map(level => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={vitals.concentrating}
            onChange={() => onVitalsChange(toggleConcentration(vitals))}
          />
          Concentration
        </label>
      </div>
    </article>
  );
}
