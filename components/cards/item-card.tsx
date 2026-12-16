import type { CardData } from '@/lib/cards/registry';

import { Badge } from '../ui/badge';

import { CardField, CardList } from './card-content';

export function ItemCard({ data }: { data: CardData<'item'> }) {
  return (
    <>
      <div className="flex flex-wrap gap-2 capitalize">
        <Badge variant="secondary">{data.category}</Badge>
        {data.rarity && <Badge variant="outline">{data.rarity}</Badge>}
      </div>
      <p>{data.description}</p>
      {(data.cost || data.weight) && (
        <dl className="grid grid-cols-2 gap-3">
          {data.cost && <CardField label="Cost" value={data.cost} />}
          {data.weight && <CardField label="Weight" value={data.weight} />}
        </dl>
      )}
      <CardList label="Properties" items={data.properties} />
    </>
  );
}
