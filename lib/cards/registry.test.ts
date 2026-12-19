import type { UIMessage } from 'ai';
import { describe, expect, it } from 'vitest';

import { SRD_ATTRIBUTION } from '../rules/attribution';
import { cardFixtures } from './fixtures';
import { characterCard } from './kinds/character';
import { itemCard } from './kinds/item';
import { locationCard } from './kinds/location';
import { namesCard } from './kinds/names';
import { npcCard } from './kinds/npc';
import {
  cardFromToolPart,
  cardToText,
  cardTypes,
  isCardToolPart,
  parseCard,
  type Card,
} from './registry';

describe('card registry', () => {
  it('round-trips every fixture', () => {
    for (const cardType of cardTypes) {
      expect(
        parseCard({
          kind: cardType.kind,
          version: cardType.version,
          data: cardFixtures[cardType.kind],
        }),
      ).toEqual({
        ok: true,
        card: {
          kind: cardType.kind,
          version: cardType.version,
          data: cardFixtures[cardType.kind],
        },
      });
    }
  });

  it('rejects an unknown kind', () => {
    expect(parseCard({ kind: 'unknown', version: 1, data: {} })).toMatchObject({
      ok: false,
      reason: 'unknown-kind',
      kind: 'unknown',
    });
  });

  it('rejects invalid character data', () => {
    expect(
      parseCard({
        kind: 'character',
        version: 1,
        data: { ...cardFixtures.character, level: 0 },
      }),
    ).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it.each([
    { armorClass: 0 },
    { armorClass: 12.5 },
    { maxHp: -1 },
    { maxHp: 7.5 },
  ])('rejects invalid character vitals: %j', vitals => {
    expect(
      parseCard({
        kind: 'character',
        version: 1,
        data: { ...cardFixtures.character, ...vitals },
      }),
    ).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it.each([null, 'not a card'])('does not throw for %s input', raw => {
    expect(() => parseCard(raw)).not.toThrow();
    expect(parseCard(raw)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('parses an available item tool output', () => {
    const part = {
      type: 'tool-create_item',
      toolCallId: 'call-1',
      state: 'output-available',
      input: cardFixtures.item,
      output: {
        kind: 'item',
        version: 1,
        data: cardFixtures.item,
      },
    } satisfies UIMessage['parts'][number];

    expect(cardFromToolPart(part)).toMatchObject({
      ok: true,
      card: { kind: 'item', data: cardFixtures.item },
    });
  });

  it('ignores a streaming item tool part', () => {
    const part = {
      type: 'tool-create_item',
      toolCallId: 'call-1',
      state: 'input-streaming',
      input: {},
    } satisfies UIMessage['parts'][number];

    expect(cardFromToolPart(part)).toBeNull();
  });

  it('ignores a text part', () => {
    const part = {
      type: 'text',
      text: 'A reply.',
    } satisfies UIMessage['parts'][number];

    expect(cardFromToolPart(part)).toBeNull();
  });

  it('ignores a non-card tool part', () => {
    const part = {
      type: 'tool-roll_dice',
      toolCallId: 'call-2',
      state: 'output-available',
      input: {},
      output: {},
    } satisfies UIMessage['parts'][number];

    expect(cardFromToolPart(part)).toBeNull();
  });

  it('parses an available rules lookup output', () => {
    const output = {
      kind: 'rule',
      version: 1,
      data: cardFixtures.rule,
    } satisfies Card;
    const part = {
      type: 'tool-lookup_rule',
      toolCallId: crypto.randomUUID(),
      state: 'output-available',
      input: { query: 'grappled' },
      output,
    } satisfies UIMessage['parts'][number];

    expect(isCardToolPart(part)).toBe(true);
    expect(cardFromToolPart(part)).toEqual({ ok: true, card: output });
  });

  it.each([0, 5])('rejects rule cards with %i passages', count => {
    expect(
      parseCard({
        kind: 'rule',
        version: 1,
        data: {
          ...cardFixtures.rule,
          passages: Array(count).fill(cardFixtures.rule.passages[0]),
        },
      }),
    ).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('provides a non-empty title for every kind', () => {
    expect(characterCard.title(cardFixtures.character).trim()).not.toBe('');
    expect(npcCard.title(cardFixtures.npc).trim()).not.toBe('');
    expect(namesCard.title(cardFixtures.names).trim()).not.toBe('');
    expect(locationCard.title(cardFixtures.location).trim()).not.toBe('');
    expect(itemCard.title(cardFixtures.item).trim()).not.toBe('');
  });

  it('formats every fixture as text', () => {
    const representativeValues = {
      character: 'Level 1 Elf Wizard',
      npc: 'Innkeeper',
      names: '- Reedmere — A quiet settlement among marsh reeds.',
      location: 'Tavern common room',
      item: 'weapon · uncommon',
      rule: SRD_ATTRIBUTION,
    };

    for (const cardType of cardTypes) {
      const card = {
        kind: cardType.kind,
        version: cardType.version,
        data: cardFixtures[cardType.kind],
      } as Card;
      const text = cardToText(card);

      expect(
        text.startsWith(
          `**${cardType.label}: ${cardType.title(card.data as never)}**`,
        ),
      ).toBe(true);
      expect(text).toContain(representativeValues[cardType.kind]);
    }
  });

  it('omits a missing NPC secret', () => {
    const text = cardToText({
      kind: 'npc',
      version: npcCard.version,
      data: { ...cardFixtures.npc, secret: undefined },
    });

    expect(text).not.toContain('**Secret:**');
  });

  it('includes character vitals in copied text', () => {
    const text = cardToText({
      kind: 'character',
      version: 1,
      data: cardFixtures.character,
    });

    expect(text).toContain('**AC:** 12');
    expect(text).toContain('**Max HP:** 7');
  });
});
