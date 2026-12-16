'use client';

import { createContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';

import { listCards, removeCard, saveCard } from '@/app/actions/cardActions';

import { createBrowserCardLibrary } from './browser-library';
import type { CardId, CardLibrary, CardSource, SavedCard } from './library';
import type { Card } from './registry';

interface CardLibraryState {
  cards: SavedCard[];
  status: 'loading' | 'ready';
  save(card: Card, source?: CardSource): Promise<SavedCard>;
  remove(id: CardId): Promise<void>;
}

export const CardLibraryContext = createContext<CardLibraryState | null>(null);

export function useCardLibrary(signedIn: boolean): CardLibraryState {
  const backend = useMemo(() => {
    const library: CardLibrary = signedIn
      ? { list: listCards, save: saveCard, remove: removeCard }
      : {
          list: () => createBrowserCardLibrary().list(),
          save: (card, source) => createBrowserCardLibrary().save(card, source),
          remove: id => createBrowserCardLibrary().remove(id),
        };
    let initial: Promise<SavedCard[]> | undefined;

    return {
      library,
      load: () =>
        (initial ??= Promise.resolve()
          .then(() => library.list())
          .catch(() => {
            toast.error('Could not load saved cards.');
            return [];
          })),
    };
  }, [signedIn]);

  const [snapshot, setSnapshot] = useState<{
    backend: typeof backend;
    cards: SavedCard[];
  }>();

  useEffect(() => {
    let active = true;
    void backend.load().then(cards => {
      if (active) {
        setSnapshot({ backend, cards });
      }
    });

    return () => {
      active = false;
    };
  }, [backend]);

  const ready = snapshot?.backend === backend;
  const cards = ready ? snapshot.cards : [];

  function updateCards(update: (cards: SavedCard[]) => SavedCard[]) {
    setSnapshot(current =>
      current?.backend === backend
        ? { backend, cards: update(current.cards) }
        : current,
    );
  }

  async function save(card: Card, source?: CardSource) {
    await backend.load();
    const saved = await backend.library.save(card, source);
    updateCards(current =>
      current.some(card => card.id === saved.id)
        ? current
        : [saved, ...current].sort((a, b) => b.createdAt - a.createdAt),
    );
    return saved;
  }

  async function remove(id: CardId) {
    const original = cards.find(card => card.id === id);
    updateCards(current => current.filter(card => card.id !== id));
    try {
      await backend.library.remove(id);
    } catch (error) {
      if (original) {
        updateCards(current =>
          current.some(card => card.id === id)
            ? current
            : [...current, original].sort((a, b) => b.createdAt - a.createdAt),
        );
      }
      throw error;
    }
  }

  return { cards, status: ready ? 'ready' : 'loading', save, remove };
}
