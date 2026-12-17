import type { RulePassage } from './types';

const headingLevels = new Map([
  ['rules-glossary/3/Swim Speed', 4],
  ['magic-items/3/Traits', 5],
  ['magic-items/3/Actions', 5],
  ['spells/2/Otherworldly Steed', 5],
  ['spells/2/Giant Insect', 5],
  ['spells/2/Draconic Spirit', 5],
  ['spells/4/Traits', 6],
  ['spells/4/Actions', 6],
]);

function slug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}

export function chunkMarkdown(
  section: string,
  markdown: string,
): RulePassage[] {
  const passages: RulePassage[] = [];
  const headings: { level: number; title: string }[] = [];
  const ids = new Map<string, number>();
  const source = markdown.replace(/^\uFEFF/, '');
  let bodyStart = 0;

  function addPassage(bodyEnd: number) {
    const text = source.slice(bodyStart, bodyEnd).trim();
    if (!text) return;

    const path = headings.map(({ title }) => title);
    const segments = headings
      .filter(({ level }) => level > 1)
      .map(({ title }) => slug(title));
    const baseId = [section, ...segments].join('/');
    const occurrence = (ids.get(baseId) ?? 0) + 1;
    ids.set(baseId, occurrence);
    passages.push({
      id: occurrence === 1 ? baseId : `${baseId}~${occurrence}`,
      title: path.at(-1) ?? section,
      path,
      text,
    });
  }

  for (const heading of source.matchAll(/^(#{1,6})[ \t]+([^\r\n]+)$/gm)) {
    const [, hashes, label] = heading;
    addPassage(heading.index);
    const title = label.trim();
    const level =
      headingLevels.get(`${section}/${hashes.length}/${title}`) ??
      hashes.length;
    while (headings.length && headings[headings.length - 1].level >= level) {
      headings.pop();
    }
    headings.push({ level, title });
    bodyStart = heading.index + heading[0].length;
  }
  addPassage(source.length);
  return passages;
}
