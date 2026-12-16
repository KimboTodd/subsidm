import type { CardLibrary, SavedCard } from './library';
import { parseCard } from './registry';
import { createSavedCard } from './store-library';

const storageKey = 'subsidm:cards';

export function createBrowserCardLibrary(
  storage: Storage = localStorage,
): CardLibrary {
  function read(): SavedCard[] {
    const serialized = storage.getItem(storageKey);
    if (serialized === null) {
      return [];
    }

    let entries: unknown;
    try {
      entries = JSON.parse(serialized);
    } catch {
      return [];
    }
    if (!Array.isArray(entries)) {
      return [];
    }

    return entries
      .flatMap((entry: SavedCard) => {
        const parsed = parseCard(entry);
        if (
          !parsed.ok ||
          typeof entry.id !== 'string' ||
          entry.userId !== 'local' ||
          typeof entry.title !== 'string' ||
          typeof entry.createdAt !== 'number' ||
          typeof entry.updatedAt !== 'number'
        ) {
          return [];
        }

        return [{ ...entry, ...parsed.card }];
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function write(cards: SavedCard[]) {
    storage.setItem(storageKey, JSON.stringify(cards));
  }

  return {
    async list() {
      return read();
    },
    async save(card, source) {
      const cards = read();
      if (source) {
        const existing = cards.find(
          saved => saved.source?.toolCallId === source.toolCallId,
        );
        if (existing) {
          return existing;
        }
      }

      const saved = createSavedCard(card, 'local', source);
      write([saved, ...cards]);
      return saved;
    },
    async remove(id) {
      const cards = read();
      const remaining = cards.filter(card => card.id !== id);
      if (remaining.length !== cards.length) {
        write(remaining);
      }
    },
  };
}
