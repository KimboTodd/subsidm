import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { SRD_ATTRIBUTION } from './attribution';
import { chunkMarkdown } from './chunk';
import { corpusDirectory, corpusFiles } from './memory';

it('indexes only the pinned chapters listed in NOTICE', () => {
  const notice = readFileSync(join(corpusDirectory, 'NOTICE.md'), 'utf8');
  expect(
    Array.from(notice.matchAll(/^- `([\w-]+\.md)`$/gm), ([, file]) => file),
  ).toEqual([...corpusFiles]);
  expect(readdirSync(corpusDirectory).sort()).toEqual(
    ['NOTICE.md', ...corpusFiles].sort(),
  );
  expect(notice).toContain(SRD_ATTRIBUTION);
});

it('returns the Grappled rule with its heading path and original Markdown', () => {
  const markdown = readFileSync(
    join(corpusDirectory, 'rules-glossary.md'),
    'utf8',
  );
  const passage = chunkMarkdown('rules-glossary', markdown).find(
    ({ title }) => title === 'Grappled [Condition]',
  );
  expect(passage).toEqual({
    id: 'rules-glossary/rules-definitions/grappled-condition',
    title: 'Grappled [Condition]',
    path: ['Rules Glossary', 'Rules Definitions', 'Grappled [Condition]'],
    text:
      'While you have the Grappled condition, you experience the following effects.\n\n' +
      "_Speed 0._ Your Speed is 0 and can't increase.\n\n" +
      '_Attacks Affected._ You have Disadvantage on attack rolls against any target other than the grappler.\n\n' +
      '_Movable._ The grappler can drag or carry you when it moves, but every foot of movement costs it 1 extra foot unless you are Tiny or two or more sizes smaller than it.',
  });
});

it('skips empty headings and gives duplicate headings distinct, repeatable IDs', () => {
  const markdown =
    '\uFEFF# Chapter\n\n## Empty\n\n### Rule\n\nFirst.\n\n### Rule\n\nSecond.';
  const passages = chunkMarkdown('chapter', markdown);

  expect(passages.map(({ id, text }) => [id, text])).toEqual([
    ['chapter/empty/rule', 'First.'],
    ['chapter/empty/rule~2', 'Second.'],
  ]);
  expect(chunkMarkdown('chapter', markdown)).toEqual(passages);
});
