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
  save(card: Card, source?: CardSource): Promise<SavedCard>; // Repeated source.toolCallId saves return the existing card.
  remove(id: CardId): Promise<void>;
}
