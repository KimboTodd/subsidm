import { App } from 'aws-cdk-lib';

import { RulesKnowledgeBaseStack } from './rules-stack';

const app = new App();
new RulesKnowledgeBaseStack(app, 'SubsidmRulesKnowledgeBase', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.AWS_REGION || 'us-east-1',
  },
});
