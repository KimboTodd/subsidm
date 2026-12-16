import type { CardData } from '@/lib/cards/registry';

import { CardField } from './card-content';

export function NpcCard({ data }: { data: CardData<'npc'> }) {
  return (
    <>
      <p>{data.role}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        <CardField label="Appearance" value={data.appearance} />
        <CardField label="Personality" value={data.personality} />
        <CardField label="Motivation" value={data.motivation} />
        {data.secret && <CardField label="Secret" value={data.secret} />}
        {data.voice && <CardField label="Voice" value={data.voice} />}
      </dl>
    </>
  );
}
