import { z } from 'zod';

export interface CardType<
  K extends string = string,
  S extends z.ZodObject = z.ZodObject,
> {
  kind: K;
  label: string;
  version: number;
  description: string;
  schema: S;
  // eslint-disable-next-line no-unused-vars -- The type-only argument documents the public title contract.
  title(data: z.infer<S>): string;
}

export function defineCardType<const K extends string, S extends z.ZodObject>(
  cardType: CardType<K, S>,
) {
  return cardType;
}
