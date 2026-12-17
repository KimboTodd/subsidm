import { expect, it, vi } from 'vitest';
import { z } from 'zod';

import { cardFixtures } from '../cards/fixtures';
import { rulesTools } from './tool';

it('accepts only queries of 2 to 80 characters after trimming', () => {
  const { inputSchema } = rulesTools({ search: async () => [] }).lookup_rule;
  expect(inputSchema).toBeInstanceOf(z.ZodType);
  if (!(inputSchema instanceof z.ZodType))
    throw new Error('Expected a Zod schema');
  for (const query of ['   ', ' x ', 'x'.repeat(81)]) {
    expect(inputSchema.safeParse({ query }).success).toBe(false);
  }
  for (const query of [' xz ', 'x'.repeat(80)]) {
    expect(inputSchema.safeParse({ query })).toEqual({
      success: true,
      data: { query: query.trim() },
    });
  }
});

it('returns a rule card with at most four passages', async () => {
  const passages = Array.from(
    { length: 5 },
    () => cardFixtures.rule.passages[0],
  );
  const search = vi.fn(async () => passages);
  const { execute } = rulesTools({ search }).lookup_rule;
  const query = 'grappled';

  await expect(
    execute?.(
      { query },
      { toolCallId: crypto.randomUUID(), messages: [], context: undefined },
    ),
  ).resolves.toEqual({
    kind: 'rule',
    version: 1,
    data: { query, passages: passages.slice(0, 4) },
  });
  expect(search).toHaveBeenCalledExactlyOnceWith(query, { limit: 4 });
});

it('returns a non-card result when there are no passages', async () => {
  const { execute } = rulesTools({ search: async () => [] }).lookup_rule;
  const query = 'quuxzork';

  await expect(
    execute?.(
      { query },
      { toolCallId: crypto.randomUUID(), messages: [], context: undefined },
    ),
  ).resolves.toEqual({ found: false, query });
});
