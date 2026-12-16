import type { DocumentStore } from '@/lib/storage/types';

import type { CardId, CardLibrary, CardSource, SavedCard } from './library';
import { getCardType, parseCard, type Card } from './registry';

const pendingSaves = new WeakMap<
  DocumentStore,
  Map<string, Promise<SavedCard>>
>();

export function createSavedCard(
  card: Card,
  userId: string,
  source?: CardSource,
): SavedCard {
  const cardType = getCardType(card.kind);
  if (!cardType) {
    throw new Error('Unknown card kind');
  }

  const now = Date.now();
  return {
    ...card,
    id: crypto.randomUUID() as CardId,
    userId,
    // The registry lookup uses the same discriminant as the card data.
    title: cardType.title(card.data as never),
    ...(source && { source }),
    createdAt: now,
    updatedAt: now,
  };
}

export function createStoreCardLibrary(
  store: DocumentStore,
  userId: string,
): CardLibrary {
  let pending = pendingSaves.get(store);
  if (!pending) {
    pending = new Map<string, Promise<SavedCard>>();
    pendingSaves.set(store, pending);
  }
  const saves = pending;

  async function list() {
    const cards = await store.listByUser<SavedCard>('card', userId);
    return cards
      .flatMap(doc => {
        const parsed = parseCard(doc);
        if (!parsed.ok) {
          return [];
        }

        return [
          {
            ...doc,
            ...parsed.card,
            title: String(doc.title),
            id: String(doc.id) as CardId,
          },
        ];
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async function persist(card: Card, source?: CardSource) {
    if (source) {
      const existing = (await list()).find(
        saved => saved.source?.toolCallId === source.toolCallId,
      );
      if (existing) {
        return existing;
      }
    }

    const saved = createSavedCard(card, userId, source);
    await store.put('card', saved);
    return saved;
  }

  return {
    list,
    async save(card, source) {
      if (!source) {
        return persist(card);
      }

      const key = JSON.stringify([userId, source.toolCallId]);
      const existing = saves.get(key);
      if (existing) {
        return existing;
      }

      const save = persist(card, source);
      saves.set(key, save);
      try {
        return await save;
      } finally {
        saves.delete(key);
      }
    },
    async remove(id) {
      const card = await store.get<SavedCard>('card', id);
      if (card?.userId === userId) {
        await store.remove('card', id, userId);
      }
    },
  };
}
