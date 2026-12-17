import { createElement, type ComponentType, type ReactNode } from 'react';

import {
  getCardType,
  type Card,
  type CardData,
  type CardKind,
} from '../../lib/cards/registry';

import { CharacterCard } from './character-card';
import { CopyCardButton } from './copy-card-button';
import { ItemCard } from './item-card';
import { LocationCard } from './location-card';
import { NamesCard } from './names-card';
import { NpcCard } from './npc-card';
import { RuleCard } from './rule-card';

const renderers: { [K in CardKind]: ComponentType<{ data: CardData<K> }> } = {
  character: CharacterCard,
  npc: NpcCard,
  names: NamesCard,
  location: LocationCard,
  item: ItemCard,
  rule: RuleCard,
};

function CardFrame<K extends CardKind>({
  kind,
  data,
  card,
  actions,
}: {
  kind: K;
  data: CardData<K>;
  card: Card;
  actions?: ReactNode;
}) {
  const cardType = getCardType(kind);
  // The registry lookup matches the same kind as the parsed data.
  const title = cardType?.title as ((data: CardData<K>) => string) | undefined;
  const Renderer = renderers[kind];

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border bg-card wrap-anywhere text-card-foreground shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b bg-muted/40 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {cardType?.label}
          </p>
          <h3 className="mt-0.5 text-lg leading-snug font-semibold">
            {title?.(data)}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <CopyCardButton card={card} />
          {actions}
        </div>
      </header>
      <div className="space-y-3 p-4 text-sm leading-relaxed text-muted-foreground">
        {createElement<{ data: CardData<K> }>(Renderer, { data })}
      </div>
    </article>
  );
}

export function CardView({
  card,
  actions,
}: {
  card: Card;
  actions?: ReactNode;
}) {
  return (
    <CardFrame
      kind={card.kind}
      data={card.data}
      card={card}
      actions={actions}
    />
  );
}
