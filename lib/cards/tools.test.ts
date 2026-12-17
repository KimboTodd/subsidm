import { expect, it } from 'vitest';

import { cardFixtures } from './fixtures';
import { parseCard } from './registry';
import { cardTools } from './tools';

it('offers the five generation tools and no create_rule tool', async () => {
  const tools = cardTools();
  const kinds = ['character', 'npc', 'names', 'location', 'item'] as const;

  expect(Object.keys(tools).sort()).toEqual(
    kinds.map(kind => `create_${kind}`).sort(),
  );

  for (const kind of kinds) {
    const data = cardFixtures[kind];
    const output = await tools[`create_${kind}`].execute?.(data, {
      toolCallId: 'call-1',
      messages: [],
      context: undefined,
    });

    expect(parseCard(output)).toEqual({
      ok: true,
      card: { kind, version: 1, data },
    });
  }
});
