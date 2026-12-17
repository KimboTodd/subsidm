import { tool, type ToolSet } from 'ai';

import { cardToolName, cardTypes, type Card } from './registry';

type CardToolOutput = {
  kind: Card['kind'];
  version: Card['version'];
  data: Card['data'];
};

export function cardTools(): ToolSet {
  return Object.fromEntries(
    cardTypes
      .filter(({ createTool }) => createTool !== false)
      .map(({ kind, version, description, schema }) => [
        cardToolName(kind),
        tool<Card['data'], CardToolOutput, Record<string, unknown>>({
          description,
          inputSchema: schema,
          execute: async data => ({ kind, version, data }),
        }),
      ]),
  );
}
