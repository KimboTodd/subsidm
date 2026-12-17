import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { SRD_ATTRIBUTION } from './attribution';
import { chunkMarkdown, statBlockSections } from './chunk';
import { corpusDirectory, corpusFiles } from './memory';

const statBlockSizeLine =
  /^_(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b[^_]*_\s*$/;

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

it('keeps stat-block sections in one passage', () => {
  const markdown = [
    '# Spells',
    '',
    '## Find Steed',
    '',
    'A steed appears.',
    '',
    '### Otherworldly Steed',
    '',
    '_Large Celestial, Fey, or Fiend (Your Choice), Neutral_',
    '',
    '**CR** None (XP 0)',
    '',
    '#### Traits',
    '',
    'A trait.',
    '',
    '#### Actions',
    '',
    'An action.',
    '',
    '#### Bonus Actions',
    '',
    'A bonus action.',
    '',
    '#### Reactions',
    '',
    'A reaction.',
    '',
    '#### Legendary Actions',
    '',
    'A legendary action.',
  ].join('\n');
  const passages = chunkMarkdown('spells', markdown);
  const statBlock = passages.find(
    ({ title }) => title === 'Otherworldly Steed',
  );

  expect(statBlock?.path).toEqual([
    'Spells',
    'Find Steed',
    'Otherworldly Steed',
  ]);
  expect(statBlock?.text).toContain('#### Traits\n\nA trait.');
  expect(statBlock?.text).toContain('#### Actions\n\nAn action.');
  expect(statBlock?.text).toContain('#### Bonus Actions\n\nA bonus action.');
  expect(statBlock?.text).toContain('#### Reactions\n\nA reaction.');
  expect(statBlock?.text).toContain(
    '#### Legendary Actions\n\nA legendary action.',
  );
  expect(passages.every(({ title }) => !statBlockSections.has(title))).toBe(
    true,
  );
});

it('resumes parent text after the stat block CR line', () => {
  const markdown = [
    '# Magic Items',
    '',
    '## Figurine of Wondrous Power',
    '',
    'A pocket-sized statuette.',
    '',
    '### Giant Fly',
    '',
    '_Large Beast, Unaligned_',
    '',
    '**CR** 0 (XP 0; PB +2)',
    '',
    '**Golden Lions (Rare).** The statuettes become Lions.',
    '',
    '## Necklace of Adaptation',
    '',
    'A magical necklace.',
  ].join('\n');
  const passages = chunkMarkdown('magic-items', markdown);
  const figurinePassages = passages.filter(
    ({ title }) => title === 'Figurine of Wondrous Power',
  );
  const giantFly = passages.find(({ title }) => title === 'Giant Fly');

  expect(figurinePassages).toHaveLength(2);
  expect(figurinePassages[1]).toMatchObject({
    id: 'magic-items/figurine-of-wondrous-power~2',
    title: 'Figurine of Wondrous Power',
    path: ['Magic Items', 'Figurine of Wondrous Power'],
  });
  expect(figurinePassages[1].text).toContain('Golden Lions');
  expect(giantFly?.text).toContain('**CR** 0');
  expect(giantFly?.text).not.toContain('Golden Lions');
});

it('keeps stat-block sections nested in the corpus', () => {
  const files = [
    'animals.md',
    'monsters-A-Z.md',
    'spells.md',
    'magic-items.md',
  ] as const;
  const corpus = files.map(file => {
    const markdown = readFileSync(join(corpusDirectory, file), 'utf8');
    return {
      file,
      markdown,
      passages: chunkMarkdown(file.slice(0, -3), markdown),
    };
  });
  const allPassages = corpus.flatMap(({ passages }) => passages);

  expect(
    allPassages.filter(({ title }) => statBlockSections.has(title)),
  ).toEqual([]);

  for (const file of ['spells.md', 'magic-items.md'] as const) {
    const { markdown, passages } = corpus.find(entry => entry.file === file)!;
    const parentByStatBlock: Record<string, string> =
      file === 'spells.md'
        ? {
            'Animated Object': 'Animate Objects',
            'Otherworldly Steed': 'Find Steed',
            'Giant Insect': 'Giant Insect',
            'Draconic Spirit': 'Summon Dragon',
          }
        : {
            'Giant Fly': 'Figurine of Wondrous Power',
            'Avatar of Death': 'Mysterious Deck',
          };
    const headings = Array.from(
      markdown.matchAll(/^(#{1,6})[ \t]+([^\r\n]+)$/gm),
    );
    const sourceStatBlockCount = headings.filter((heading, index) => {
      const start = (heading.index ?? 0) + heading[0].length;
      const end = headings[index + 1]?.index ?? markdown.length;
      const firstLine = markdown
        .slice(start, end)
        .split(/\r?\n/)
        .find(line => line.trim())
        ?.trim();

      return firstLine ? statBlockSizeLine.test(firstLine) : false;
    }).length;
    const statBlocks = passages.filter(({ text }) => {
      const firstLine = text
        .split(/\r?\n/)
        .find(line => line.trim())
        ?.trim();

      return firstLine ? statBlockSizeLine.test(firstLine) : false;
    });

    expect(statBlocks).toHaveLength(sourceStatBlockCount);
    expect(statBlocks.map(({ title }) => title).sort()).toEqual(
      Object.keys(parentByStatBlock).sort(),
    );
    for (const statBlock of statBlocks) {
      expect(statBlock.path).toContain(parentByStatBlock[statBlock.title]);
    }
  }
});

it('keeps explanatory section headings outside stat blocks as passages', () => {
  const examples = [
    ['monsters.md', 'A monster can take the actions in this section'],
    ['playing-the-game.md', '**Actions**'],
  ] as const;

  for (const [file, excerpt] of examples) {
    const markdown = readFileSync(join(corpusDirectory, file), 'utf8');
    const passages = chunkMarkdown(file.slice(0, -3), markdown);

    expect(
      passages.some(
        ({ title, text }) => title === 'Actions' && text.includes(excerpt),
      ),
    ).toBe(true);
  }
});
