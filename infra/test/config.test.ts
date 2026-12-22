import { deepEqual, equal, throws } from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { App } from 'aws-cdk-lib';

import { loadConfig } from '../config';

const { context: defaults } = JSON.parse(
  readFileSync(new URL('../cdk.json', import.meta.url), 'utf8'),
);

test('loads the committed deploy settings without any ARN context', () => {
  const config = loadConfig(new App({ context: defaults }));
  deepEqual(config, {
    region: 'us-east-2',
    vercelTeamSlug: defaults.vercelTeamSlug,
    vercelProject: 'subsidm',
    alertEmail: defaults.alertEmail,
    useExistingVercelOidcProvider: false,
    bedrockProjectArn: undefined,
    anomalyMonitorArn: undefined,
  });
});

test('names the missing required context key', () => {
  const app = new App({ context: { ...defaults, vercelProject: '' } });
  throws(() => loadConfig(app), /Missing required CDK context "vercelProject"/);
});

test('parses the CLI form of the OIDC import switch', () => {
  for (const [value, expected] of [['true', true], ['false', false]] as const) {
    const app = new App({ context: { ...defaults, useExistingVercelOidcProvider: value } });
    equal(loadConfig(app).useExistingVercelOidcProvider, expected);
  }
  const invalid = new App({ context: { ...defaults, useExistingVercelOidcProvider: 'yes' } });
  throws(() => loadConfig(invalid), /"useExistingVercelOidcProvider": expected true or false/);
});
