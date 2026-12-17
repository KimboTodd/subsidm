import { z } from 'zod';

import { defineCardType } from '../define';
import { field, lines, list } from '../text';

const itemSchema = z
  .object({
    name: z.string().describe('Give the item a name.'),
    category: z
      .enum(['weapon', 'armor', 'gear', 'consumable', 'treasure', 'magic'])
      .describe('Choose the item category.'),
    rarity: z
      .enum([
        'common',
        'uncommon',
        'rare',
        'very rare',
        'legendary',
        'artifact',
      ])
      .optional()
      .describe('Choose a rarity when the item has one.'),
    description: z.string().describe('Describe the item.'),
    properties: z
      .array(z.string().describe('Name one property.'))
      .describe('List the item’s properties.'),
    cost: z
      .string()
      .optional()
      .describe('Give the item’s cost, including currency.'),
    weight: z
      .string()
      .optional()
      .describe('Give the item’s weight, including units.'),
  })
  .describe('Item data.');

export const itemCard = defineCardType({
  kind: 'item',
  label: 'Item',
  version: 1,
  description: 'Create an item card when the DM asks for an item.',
  schema: itemSchema,
  title: data => data.name,
  toText: data =>
    lines(
      data.rarity ? `${data.category} · ${data.rarity}` : data.category,
      data.description,
      data.cost && field('Cost', data.cost),
      data.weight && field('Weight', data.weight),
      list('Properties', data.properties),
    ),
});
