import type { UIMessage } from 'ai';
import { z } from 'zod';

import { characterCard } from './kinds/character';
import { itemCard } from './kinds/item';
import { locationCard } from './kinds/location';
import { namesCard } from './kinds/names';
import { npcCard } from './kinds/npc';

export const cardTypes = [
  characterCard,
  npcCard,
  namesCard,
  locationCard,
  itemCard,
] as const;

type AnyCardType = (typeof cardTypes)[number];

export type CardKind = AnyCardType['kind'];
export type CardData<K extends CardKind> = z.infer<
  Extract<AnyCardType, { kind: K }>['schema']
>;
export type Card = {
  [K in CardKind]: { kind: K; version: number; data: CardData<K> };
}[CardKind];

export type ParsedCard =
  | { ok: true; card: Card }
  | {
      ok: false;
      reason: 'unknown-kind' | 'invalid';
      kind?: string;
      raw: unknown;
    };

export const CARD_TOOL_PREFIX = 'create_';

export function cardToolName(kind: CardKind): `create_${CardKind}` {
  return `${CARD_TOOL_PREFIX}${kind}` as `create_${CardKind}`;
}

export function getCardType(kind: string): AnyCardType | undefined {
  return cardTypes.find(cardType => cardType.kind === kind);
}

export function cardToText(card: Card): string {
  const cardType = getCardType(card.kind);
  if (!cardType) {
    throw new Error('Unknown card kind');
  }

  const title = cardType.title(card.data as never);
  const body = cardType.toText(card.data as never);
  return `**${cardType.label}: ${title}**\n\n${body}`;
}

export function parseCard(raw: unknown): ParsedCard {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'invalid', raw };
  }

  const candidate = raw as {
    kind?: unknown;
    version?: unknown;
    data?: unknown;
  };

  if (typeof candidate.kind !== 'string') {
    return { ok: false, reason: 'invalid', raw };
  }

  const cardType = getCardType(candidate.kind);

  if (!cardType) {
    return {
      ok: false,
      reason: 'unknown-kind',
      kind: candidate.kind,
      raw,
    };
  }

  if (candidate.version !== cardType.version) {
    return { ok: false, reason: 'invalid', raw };
  }

  const parsed = cardType.schema.safeParse(candidate.data);

  if (!parsed.success) {
    return { ok: false, reason: 'invalid', raw };
  }

  return {
    ok: true,
    card: {
      kind: cardType.kind,
      version: cardType.version,
      data: parsed.data,
    } as Card,
  };
}

export function cardFromToolPart(
  part: UIMessage['parts'][number],
): ParsedCard | null {
  if (!part.type.startsWith(`tool-${CARD_TOOL_PREFIX}`)) {
    return null;
  }

  if (!('state' in part) || part.state !== 'output-available') {
    return null;
  }

  return parseCard(part.output);
}
