'use client';

import { createContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';

import { listCards, removeCard, saveCard } from '@/app/actions/cardActions';

import { createBrowserCardLibrary } from './browser-library';
import type { CardId, CardLibrary, CardSource, SavedCard } from './library';
import type { Card } from './registry';

interface CardLibraryState {
  cards: SavedCard[];
  status: 'loading' | 'ready' | 'error';
  retry(): void;
  save(card: Card, source?: CardSource): Promise<SavedCard>;
  remove(id: CardId): Promise<void>;
}

export const CardLibraryContext = createContext<CardLibraryState | null>(null);

async function loadCards(library: CardLibrary): Promise<SavedCard[]> {
  for (const delay of [500, 1500]) {
    try {
      return await library.list();
    } catch {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  return library.list();
}

export function useCardLibrary(signedIn: boolean): CardLibraryState {
  const [attempt, setAttempt] = useState(0);
  const backend = useMemo(() => {
    const library: CardLibrary = signedIn
      ? { list: listCards, save: saveCard, remove: removeCard }
      : {
          list: () => createBrowserCardLibrary().list(),
          save: (card, source) => createBrowserCardLibrary().save(card, source),
          remove: id => createBrowserCardLibrary().remove(id),
        };
    let pending: Promise<SavedCard[]> | undefined;
    let loaded: SavedCard[] | undefined;
    let failed: { error: unknown } | undefined;

    return {
      attempt,
      library,
      load() {
        if (loaded) return Promise.resolve(loaded);
        if (failed) return Promise.reject(failed.error);
        return (pending ??= loadCards(library).then(
          cards => {
            loaded = cards;
            pending = undefined;
            return cards;
          },
          error => {
            failed = { error };
            pending = undefined;
            throw error;
          },
        ));
      },
    };
    // Each retry gets its own load state, like a change of library.
  }, [signedIn, attempt]);

  const [snapshot, setSnapshot] = useState<{
    backend: typeof backend;
    status: 'ready' | 'error';
    cards: SavedCard[];
  }>();

  useEffect(() => {
    let active = true;
    void backend.load().then(
      cards => {
        if (active) setSnapshot({ backend, cards, status: 'ready' });
      },
      () => {
        if (!active) return;
        setSnapshot({ backend, cards: [], status: 'error' });
        toast.error('Could not load saved cards.');
      },
    );

    return () => {
      active = false;
    };
  }, [backend]);

  const currentSnapshot = snapshot?.backend === backend ? snapshot : undefined;
  const cards = currentSnapshot?.cards ?? [];
  const status = currentSnapshot?.status ?? 'loading';

  function retry() {
    if (status === 'error') {
      setAttempt(current =>
        current === backend.attempt ? current + 1 : current,
      );
    }
  }

  function updateCards(update: (cards: SavedCard[]) => SavedCard[]) {
    setSnapshot(current =>
      current?.backend === backend
        ? { ...current, cards: update(current.cards) }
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

  return { cards, status, retry, save, remove };
}
