import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import MiniSearch from 'minisearch';

import { chunkMarkdown } from './chunk';
import type { RulesSource } from './types';

export const corpusDirectory = join(process.cwd(), 'data', 'srd-5.2.1');
export const corpusFiles = [
  'animals.md',
  'character-creation.md',
  'character-origins.md',
  'classes.md',
  'equipment.md',
  'feats.md',
  'gameplay-toolbox.md',
  'magic-items.md',
  'monsters-A-Z.md',
  'monsters.md',
  'playing-the-game.md',
  'rules-glossary.md',
  'spells.md',
] as const;

const stopWords = new Set(
  'a am an and are as at be been by can could did do does first for from had has have how i if in is it me much my of on or our should still than that the their them then there these they this to was we were what when where which who why will with would you your'.split(
    ' ',
  ),
);

const statBlockSizeLine =
  /^_(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b[^_]*_\s*$/;

export const queryAliases: readonly (readonly [
  phrase: string,
  srdTerms: string,
])[] = [
  ['death save', 'death saving throw'],
  ['hold breath', 'suffocation'],
];

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’](?:s|m)\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(term => term && !stopWords.has(term))
    .map(term => {
      if (term.length <= 3 || /(?:ss|us|is)$/.test(term)) return term;
      return /(?:ch|sh|ss|x|z|s)es$/.test(term)
        ? term.slice(0, -2)
        : term.replace(/s$/, '');
    });
}

const aliasTerms = queryAliases.map(([phrase, srdTerms]) => ({
  phrase: tokenize(phrase),
  srdTerms: tokenize(srdTerms),
}));

export function tokenizeQuery(query: string): string[] {
  const terms = new Set(tokenize(query));
  const aliases = aliasTerms.filter(({ phrase }) =>
    phrase.every(term => terms.has(term)),
  );
  return [
    ...new Set([...terms, ...aliases.flatMap(({ srdTerms }) => srdTerms)]),
  ];
}

function searchText(text: string): string {
  return text.replace(/<[^>]+>/g, ' ');
}

function searchCoverageText(text: string): string {
  return searchText(text)
    .replace(/\bAC\b/g, 'AC Armor Class')
    .replace(/\bHP\b/g, 'HP Hit Points');
}

async function buildIndex() {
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
  const documents = passages.map(passage => {
    const firstLine = passage.text
      .split(/\r?\n/)
      .find(line => line.trim())
      ?.trim();
    const statBlockTitle =
      firstLine && statBlockSizeLine.test(firstLine) ? passage.title : '';

    return {
      ...passage,
      title: statBlockTitle ? '' : passage.title,
      statBlockTitle,
      context: passage.path.slice(2, -1).join(' '),
      text: searchText(passage.text),
      coverageText: searchCoverageText(passage.text),
    };
  });
  const termSets = new Map(
    documents.map(({ id, title, statBlockTitle, context, coverageText }) => {
      const searchTitle = title || statBlockTitle;
      return [
        id,
        {
          title: new Set(tokenize(searchTitle)),
          all: new Set(tokenize(`${searchTitle} ${context} ${coverageText}`)),
        },
      ];
    }),
  );
  const index = new MiniSearch<(typeof documents)[number]>({
    fields: ['title', 'statBlockTitle', 'context', 'text'],
    tokenize,
    searchOptions: {
      boost: { title: 8, statBlockTitle: 4, context: 2 },
      prefix: term => term.length >= 5,
      fuzzy: term => (term.length >= 5 ? 0.2 : false),
    },
  });
  index.addAll(documents);
  return {
    index,
    passages: new Map(passages.map(passage => [passage.id, passage])),
    termSets,
  };
}

export function memoryRulesSource(): RulesSource {
  let corpus: ReturnType<typeof buildIndex> | undefined;

  return {
    async search(query, { limit = 4 } = {}) {
      const terms = tokenizeQuery(query);
      if (terms.length === 0 || limit <= 0) return [];

      corpus ??= buildIndex().catch(error => {
        corpus = undefined;
        throw error;
      });
      const { index, passages, termSets } = await corpus;
      return index
        .search(query, {
          tokenize: () => terms,
          boostDocument: (id: string, term) =>
            id.startsWith('rules-glossary/') &&
            termSets.get(id)?.title.has(term)
              ? 2
              : 1,
        })
        .map(({ id, score }) => {
          const passage = passages.get(id)!;
          const matches = termSets.get(id)!;
          const coverage = terms.every(term => matches.all.has(term)) ? 4 : 1;
          const topic = matches.title.has(terms[0]) ? 2 : 1;
          const titleInQuery =
            matches.title.size > 0 &&
            [...matches.title].every(term => terms.includes(term))
              ? 3
              : 1;
          return { passage, score: score * coverage * topic * titleInQuery };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(({ passage }) => passage);
    },
  };
}
