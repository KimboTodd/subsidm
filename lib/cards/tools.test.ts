import { expect, it } from 'vitest';

import { cardFixtures } from './fixtures';
import { cardTypes, parseCard } from './registry';
import { cardTools } from './tools';

it('has one tool per card kind and returns a valid fixture card', async () => {
  const tools = cardTools();

  expect(Object.keys(tools).sort()).toEqual(
    cardTypes.map(({ kind }) => `create_${kind}`).sort(),
  );

  for (const { kind, version } of cardTypes) {
    const data = cardFixtures[kind];
    const output = await tools[`create_${kind}`].execute?.(data, {
      toolCallId: 'call-1',
      messages: [],
      context: undefined,
    });

    expect(parseCard(output)).toEqual({
      ok: true,
      card: { kind, version, data },
    });
  }
});
