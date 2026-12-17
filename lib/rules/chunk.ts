import type { RulePassage } from './types';

const headingLevels = new Map([
  ['rules-glossary/3/Swim Speed', 4],
  ['magic-items/4/Giant Fly', 5],
  ['magic-items/4/Avatar of Death', 5],
  ['spells/4/Animated Object', 5],
  ['spells/2/Otherworldly Steed', 5],
  ['spells/2/Giant Insect', 5],
  ['spells/2/Draconic Spirit', 5],
]);

export const statBlockSections = new Set([
  'Traits',
  'Actions',
  'Bonus Actions',
  'Reactions',
  'Legendary Actions',
]);

const statBlockSizeLine =
  /^_(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b[^_]*_\s*$/;
const statBlockFieldLine =
  /^\*\*(?:AC|Initiative|HP|Speed|Saving Throws|Skills|Resistances|Vulnerabilities|Immunities|Senses|Languages|CR)\*\*/;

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
  type Heading = {
    index: number;
    end: number;
    level: number;
    title: string;
    isStatBlock: boolean;
    resumeStart?: number;
  };
  const matches = Array.from(source.matchAll(/^(#{1,6})[ \t]+([^\r\n]+)$/gm));
  const parsedHeadings: Heading[] = matches.map((heading, index) => {
    const [, hashes, label] = heading;
    const headingIndex = heading.index ?? 0;
    const end = headingIndex + heading[0].length;
    const nextIndex = matches[index + 1]?.index ?? source.length;
    const firstLine = source
      .slice(end, nextIndex)
      .split(/\r?\n/)
      .find(line => line.trim())
      ?.trim();
    const title = label.trim();

    return {
      index: headingIndex,
      end,
      level:
        headingLevels.get(`${section}/${hashes.length}/${title}`) ??
        hashes.length,
      title,
      isStatBlock: firstLine ? statBlockSizeLine.test(firstLine) : false,
    };
  });
  for (const [index, heading] of parsedHeadings.entries()) {
    if (!heading.isStatBlock) continue;

    const nextSectionEnd =
      parsedHeadings
        .slice(index + 1)
        .find(({ title }) => !statBlockSections.has(title))?.index ??
      source.length;
    const body = source.slice(heading.end, nextSectionEnd);
    const crLine = body.match(/^\*\*CR\*\*[^\r\n]*/m);
    if (!crLine || crLine.index === undefined) continue;

    const resumeStart = heading.end + crLine.index + crLine[0].length;
    const nextLine = source
      .slice(resumeStart, nextSectionEnd)
      .split(/\r?\n/)
      .find(line => line.trim() && !/^<hr\s*\/?>$/i.test(line.trim()))
      ?.trim();
    if (
      nextLine &&
      !/^#{1,6}[ \t]+/.test(nextLine) &&
      !statBlockFieldLine.test(nextLine)
    ) {
      heading.resumeStart = resumeStart;
    }
  }
  let bodyStart = 0;

  function addPassage(bodyEnd: number, pathHeadings = headings) {
    const text = source.slice(bodyStart, bodyEnd).trim();
    if (!text) return;

    const path = pathHeadings.map(({ title }) => title);
    const segments = pathHeadings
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

  let activeStatBlock: Heading | undefined;
  for (const heading of parsedHeadings) {
    let passageClosed = false;
    if (activeStatBlock) {
      if (
        activeStatBlock.resumeStart !== undefined &&
        activeStatBlock.resumeStart < heading.index
      ) {
        addPassage(activeStatBlock.resumeStart);
        bodyStart = activeStatBlock.resumeStart;
        headings.pop();
        activeStatBlock = undefined;
      } else if (statBlockSections.has(heading.title)) {
        continue;
      } else {
        addPassage(heading.index);
        activeStatBlock = undefined;
        passageClosed = true;
      }
    }

    if (!passageClosed) addPassage(heading.index);

    while (
      headings.length &&
      headings[headings.length - 1].level >= heading.level
    ) {
      headings.pop();
    }
    headings.push({ level: heading.level, title: heading.title });
    bodyStart = heading.end;
    if (heading.isStatBlock) activeStatBlock = heading;
  }
  if (activeStatBlock?.resumeStart !== undefined) {
    addPassage(activeStatBlock.resumeStart);
    bodyStart = activeStatBlock.resumeStart;
    headings.pop();
  }
  addPassage(source.length);
  return passages;
}
