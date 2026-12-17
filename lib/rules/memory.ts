import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import MiniSearch from 'minisearch';
import { stemmer } from 'stemmer';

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
  'a am an and are as at be been by can could did do does for from had has have how i if in is it me many my much of on or our should still than that the their them then there these they this to was we were what when where which who why will with would you your'.split(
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

function tokenizeSurface(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’](?:s|m)\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(term => term && !stopWords.has(term));
}

export function tokenize(text: string): string[] {
  return tokenizeSurface(text).map(stemmer);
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
          surfaceTitle: new Set(tokenizeSurface(searchTitle)),
          all: new Set(tokenize(`${searchTitle} ${context} ${coverageText}`)),
          isStatBlockTitle: Boolean(statBlockTitle),
        },
      ];
    }),
  );
  const titleTermFrequency = new Map<string, number>();
  for (const { title, statBlockTitle } of documents) {
    const searchTitle = title || statBlockTitle;
    for (const term of new Set(tokenizeSurface(searchTitle))) {
      titleTermFrequency.set(term, (titleTermFrequency.get(term) ?? 0) + 1);
    }
  }
  const index = new MiniSearch<(typeof documents)[number]>({
    fields: ['title', 'statBlockTitle', 'context', 'text'],
    tokenize,
    searchOptions: {
      boost: { title: 8, statBlockTitle: 3, context: 2 },
      prefix: term => term.length >= 5,
      fuzzy: term => (term.length >= 5 ? 0.2 : false),
    },
  });
  index.addAll(documents);
  return {
    index,
    passages: new Map(passages.map(passage => [passage.id, passage])),
    termSets,
    titleTermFrequency,
  };
}

export function memoryRulesSource(): RulesSource {
  let corpus: ReturnType<typeof buildIndex> | undefined;

  return {
    async search(query, { limit = 4 } = {}) {
      const terms = tokenizeQuery(query);
      const surfaceTerms = new Set(tokenizeSurface(query));
      const firstSurfaceTerm = surfaceTerms.values().next().value;
      if (terms.length === 0 || limit <= 0) return [];

      corpus ??= buildIndex().catch(error => {
        corpus = undefined;
        throw error;
      });
      const { index, passages, termSets, titleTermFrequency } = await corpus;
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
          const topic =
            firstSurfaceTerm && matches.surfaceTitle.has(firstSurfaceTerm)
              ? 1 + 2 / (titleTermFrequency.get(firstSurfaceTerm) ?? 1)
              : 1;
          const titleInQuery =
            matches.title.size > 0 &&
            [...matches.title].every(term => terms.includes(term))
              ? 3
              : 1;
          const fullTitle =
            matches.title.size > 1 &&
            [...matches.title].every(term => terms.includes(term))
              ? 1.5
              : 1;
          const descriptiveTitle =
            matches.title.size > 0 &&
            [...matches.title].every(term => terms.includes(term)) &&
            matches.title.size >= terms.length / 2
              ? 3
              : fullTitle;
          const titleScore = matches.isStatBlockTitle
            ? titleInQuery
            : descriptiveTitle;
          return { passage, score: score * coverage * topic * titleScore };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(({ passage }) => passage);
    },
  };
}
