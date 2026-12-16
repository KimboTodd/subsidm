export function CardList({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;

  return (
    <div className="space-y-1">
      <p className="font-medium text-card-foreground">{label}</p>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function CardField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-medium text-card-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
