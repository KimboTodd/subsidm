import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readRulePassages } from '../lib/rules/corpus';

const output = resolve(process.argv[2] ?? 'corpus-out');
const source = fileURLToPath(new URL('../data/srd-5.2.1/', import.meta.url));
const passages = await readRulePassages(file =>
  readFile(join(source, file), 'utf8'),
);
await mkdir(output);

for (const { id, title, path, text } of passages) {
  const document = join(output, `${id}.txt`);
  const section = path.slice(0, -1).join(' > ') || path[0] || title;
  await mkdir(dirname(document), { recursive: true });
  await Promise.all([
    writeFile(document, `${title}\n${path.join(' > ')}\n\n${text}\n`),
    writeFile(
      `${document}.metadata.json`,
      JSON.stringify({ metadataAttributes: { passage_id: id, title, section } }),
    ),
  ]);
}

process.stdout.write(`Exported ${passages.length} SRD passages to ${output}\n`);
