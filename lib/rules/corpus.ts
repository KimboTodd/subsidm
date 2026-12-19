import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { chunkMarkdown } from './chunk';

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

function readBundledChapter(file: string) {
  return readFile(join(corpusDirectory, file), 'utf8');
}

export async function readRulePassages(readChapter = readBundledChapter) {
  return (
    await Promise.all(
      corpusFiles.map(async file =>
        chunkMarkdown(file.slice(0, -3), await readChapter(file)),
      ),
    )
  ).flat();
}
