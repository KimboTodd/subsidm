import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { chunkMarkdown } from './chunk';
import { evaluateHeldout, heldoutCases } from './heldout-eval';
import { corpusDirectory, corpusFiles, memoryRulesSource } from './memory';

it('measures held-out retrieval without enforcing a hit-rate threshold', async () => {
  const passages = (
    await Promise.all(
      corpusFiles.map(async file =>
        chunkMarkdown(
          file.slice(0, -3),
          await readFile(join(corpusDirectory, file), 'utf8'),
        ),
      ),
    )
  ).flat();
  const passageIds = new Set(passages.map(({ id }) => id));
  const missingIds = heldoutCases
    .map(({ expectedId }) => expectedId)
    .filter(id => !passageIds.has(id));
  expect(missingIds).toEqual([]);

  const report = await evaluateHeldout(memoryRulesSource());
  for (const { input, results, top1, top3 } of report) {
    const total = results.length;
    const rate = (hits: number) =>
      `${hits}/${total} (${((hits / total) * 100).toFixed(1)}%)`;
    process.stdout.write(
      `MiniSearch ${input}: top-1 ${rate(top1)}, top-3 ${rate(top3)}\n`,
    );
    if (process.env.RULES_EVAL_VERBOSE !== '1') continue;
    for (const { query, expectedId, ids, rank } of results) {
      if (rank !== 1) {
        process.stdout.write(
          `${rank ? `rank ${rank}` : 'top-3 miss'} | ${query} | expected ${expectedId} | got ${ids.join(', ')}\n`,
        );
      }
    }
  }
});
