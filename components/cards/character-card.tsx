import type { CardData } from '@/lib/cards/registry';

import { CardField, CardList } from './card-content';

const abilities = [
  ['strength', 'STR'],
  ['dexterity', 'DEX'],
  ['constitution', 'CON'],
  ['intelligence', 'INT'],
  ['wisdom', 'WIS'],
  ['charisma', 'CHA'],
] as const;

export function CharacterCard({ data }: { data: CardData<'character'> }) {
  return (
    <>
      <p>
        Level {data.level} {data.species} {data.class}
      </p>
      {(data.armorClass !== undefined || data.maxHp !== undefined) && (
        <dl className="grid grid-cols-2 gap-3">
          {data.armorClass !== undefined && (
            <CardField label="AC" value={String(data.armorClass)} />
          )}
          {data.maxHp !== undefined && (
            <CardField label="Max HP" value={String(data.maxHp)} />
          )}
        </dl>
      )}
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {abilities.map(([ability, label]) => (
          <div
            key={ability}
            className="rounded-md border bg-muted/50 px-2 py-1.5 text-center"
          >
            <dt className="text-xs font-medium" title={ability}>
              {label}
            </dt>
            <dd className="text-base font-semibold text-card-foreground tabular-nums">
              {data.abilities[ability]}
            </dd>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-2 gap-3">
        <CardField label="Alignment" value={data.alignment} />
        <CardField label="Background" value={data.background} />
      </dl>
      <dl className="space-y-2">
        <CardField label="Appearance" value={data.appearance} />
        <CardField label="Bio" value={data.bio} />
      </dl>
      <div className="grid gap-3 sm:grid-cols-3">
        <CardList label="Skills" items={data.skills} />
        <CardList label="Equipment" items={data.equipment} />
        <CardList label="Spells" items={data.spells} />
      </div>
    </>
  );
}
