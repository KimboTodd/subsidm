import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { readRulePassages } from '../../lib/rules/corpus';

test('exports one document and metadata sidecar per bundled passage', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'subsidm-corpus-'));
  const output = join(temporary, 'export');
  const source = fileURLToPath(new URL('../../data/srd-5.2.1/', import.meta.url));
  try {
    const passages = await readRulePassages(file =>
      readFile(join(source, file), 'utf8'),
    );
    execFileSync(process.execPath, [
      '--import',
      'tsx',
      'export-corpus.ts',
      output,
    ]);
    const files = await readdir(output, { recursive: true });
    assert.equal(
      files.filter(file => file.endsWith('.txt')).length,
      passages.length,
    );
    assert.equal(
      files.filter(file => file.endsWith('.metadata.json')).length,
      passages.length,
    );

    const id = 'rules-glossary/rules-definitions/prone-condition';
    const passage = passages.find(passage => passage.id === id);
    assert.ok(passage);
    assert.ok(
      (await readFile(join(output, `${id}.txt`), 'utf8')).includes(passage.text),
    );
    assert.deepEqual(
      JSON.parse(await readFile(join(output, `${id}.txt.metadata.json`), 'utf8')),
      {
        metadataAttributes: {
          passage_id: id,
          title: 'Prone [Condition]',
          section: 'Rules Glossary > Rules Definitions',
        },
      },
    );
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
