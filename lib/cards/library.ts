import type { Card } from './registry';

export type CardId = string & { readonly __brand: 'CardId' };

export interface CardSource {
  chatId: string;
  messageId: string;
  toolCallId: string;
}

export type SavedCard = Card & {
  id: CardId;
  userId: string;
  title: string;
  source?: CardSource;
  createdAt: number;
  updatedAt: number;
};

export interface CardLibrary {
  list(): Promise<SavedCard[]>;
  // eslint-disable-next-line no-unused-vars -- These type-only arguments define the save contract.
  save(card: Card, source?: CardSource): Promise<SavedCard>; // Repeated source.toolCallId saves return the existing card.
  // eslint-disable-next-line no-unused-vars -- This type-only argument defines the remove contract.
  remove(id: CardId): Promise<void>;
}
