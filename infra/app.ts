import { App } from 'aws-cdk-lib';

import { AppAccessStack } from './app-access-stack';
import { loadConfig } from './config';
import { RulesKnowledgeBaseStack } from './rules-stack';

const app = new App();
const account = process.env.CDK_DEFAULT_ACCOUNT;
const { region, ...appAccessConfig } = loadConfig(app);

const appAccess = new AppAccessStack(app, 'SubsidmAppAccess', {
  env: { account, region },
  ...appAccessConfig,
});
const rules = new RulesKnowledgeBaseStack(app, 'SubsidmRulesKnowledgeBase', {
  env: { account, region: 'us-east-1' },
  appRole: appAccess.appRole,
});
rules.addStackDependency(appAccess);
