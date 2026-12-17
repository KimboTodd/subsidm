import type { UIMessage } from 'ai';
import { describe, expect, it } from 'vitest';

import { cardFixtures } from '../cards/fixtures';
import { itemCard } from '../cards/kinds/item';
import { hasAssistantContent } from './reply';

const itemPart = {
  type: 'tool-create_item',
  toolCallId: 'call-1',
  state: 'output-available',
  input: cardFixtures.item,
  output: { kind: 'item', version: itemCard.version, data: cardFixtures.item },
} satisfies UIMessage['parts'][number];

describe('hasAssistantContent', () => {
  it.each<{
    label: string;
    role: UIMessage['role'];
    part: UIMessage['parts'][number];
    expected: boolean;
  }>([
    {
      label: 'assistant text',
      role: 'assistant',
      part: { type: 'text', text: 'At your service.' },
      expected: true,
    },
    {
      label: 'only a card',
      role: 'assistant',
      part: itemPart,
      expected: true,
    },
    {
      label: 'only a rule card',
      role: 'assistant',
      part: {
        type: 'tool-lookup_rule',
        toolCallId: crypto.randomUUID(),
        state: 'output-available',
        input: { query: 'grappled' },
        output: { kind: 'rule', version: 1, data: cardFixtures.rule },
      },
      expected: true,
    },
    {
      label: 'only an empty rules lookup',
      role: 'assistant',
      part: {
        type: 'tool-lookup_rule',
        toolCallId: crypto.randomUUID(),
        state: 'output-available',
        input: { query: 'unknown' },
        output: { found: false, query: 'unknown' },
      },
      expected: false,
    },
    {
      label: 'blank assistant text',
      role: 'assistant',
      part: { type: 'text', text: ' \n\t' },
      expected: false,
    },
    {
      label: 'a user message',
      role: 'user',
      part: { type: 'text', text: 'Make me an item.' },
      expected: false,
    },
    {
      label: 'an invalid card output',
      role: 'assistant',
      part: {
        ...itemPart,
        output: { ...itemPart.output, data: {} },
      },
      expected: false,
    },
  ])('returns $expected for $label', ({ role, part, expected }) => {
    expect(hasAssistantContent({ id: 'message-1', role, parts: [part] })).toBe(
      expected,
    );
  });
});
