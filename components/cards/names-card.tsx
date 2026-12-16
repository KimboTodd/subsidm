import type { CardData } from '@/lib/cards/registry';

export function NamesCard({ data }: { data: CardData<'names'> }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {data.names.map(({ name, note }, index) => (
        <li key={index}>
          <p className="font-medium text-card-foreground">{name}</p>
          {note && <p>{note}</p>}
        </li>
      ))}
    </ul>
  );
}
