import { expect, it } from 'vitest';

import { readRulePassages } from './corpus';
import { evaluateHeldout, heldoutCases, printRulesEval } from './heldout-eval';
import { memoryRulesSource } from './memory';

it('measures held-out retrieval without enforcing a hit-rate threshold', async () => {
  const passages = await readRulePassages();
  const passageIds = new Set(passages.map(({ id }) => id));
  const missingIds = heldoutCases
    .map(({ expectedId }) => expectedId)
    .filter(id => !passageIds.has(id));
  expect(missingIds).toEqual([]);

  const report = await evaluateHeldout(memoryRulesSource());
  for (const result of report)
    printRulesEval(`MiniSearch ${result.input}`, result);
});
