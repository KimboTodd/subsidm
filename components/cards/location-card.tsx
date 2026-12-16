import type { CardData } from '@/lib/cards/registry';

import { CardList } from './card-content';

export function LocationCard({ data }: { data: CardData<'location'> }) {
  return (
    <>
      <p className="font-medium text-card-foreground">{data.type}</p>
      <p>{data.description}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <CardList label="Senses" items={data.senses} />
        <CardList label="Features" items={data.features} />
        <CardList label="Hooks" items={data.hooks} />
      </div>
    </>
  );
}
