import {
  type Collection,
  type DocumentStore,
  type StoredDocument,
} from './types';

interface MemoryEntry {
  document: StoredDocument;
  score: number;
  sequence: number;
}

interface MemoryState {
  documents: Map<string, MemoryEntry>;
  sequence: number;
}

const globalForMemory = globalThis as typeof globalThis & {
  __subsidmMemoryStore?: MemoryState;
};

const state = (globalForMemory.__subsidmMemoryStore ??= {
  documents: new Map(),
  sequence: 0,
});

function documentKey(collection: Collection, id: string) {
  return `${collection}:${id}`;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function createMemoryStore(): DocumentStore {
  return {
    async get<T extends StoredDocument>(collection: Collection, id: string) {
      const entry = state.documents.get(documentKey(collection, id));

      return entry ? (clone(entry.document) as T) : null;
    },

    async put<T extends StoredDocument>(collection: Collection, doc: T) {
      state.sequence += 1;
      state.documents.set(documentKey(collection, doc.id), {
        document: clone(doc),
        score: Date.now(),
        sequence: state.sequence,
      });
    },

    async update<T extends StoredDocument>(
      collection: Collection,
      id: string,
      patch: Partial<T>,
    ) {
      const key = documentKey(collection, id);
      const entry = state.documents.get(key);

      if (entry) {
        state.documents.set(key, {
          ...entry,
          document: {
            ...entry.document,
            ...clone(patch),
          },
        });
      }
    },

    async listByUser<T extends StoredDocument>(
      collection: Collection,
      userId: string,
    ) {
      return [...state.documents.entries()]
        .filter(
          ([key, entry]) =>
            key.startsWith(`${collection}:`) &&
            entry.document.userId === userId,
        )
        .sort(
          ([, left], [, right]) =>
            right.score - left.score || right.sequence - left.sequence,
        )
        .map(([, entry]) => clone(entry.document) as T);
    },

    async remove(collection: Collection, id: string, userId: string) {
      const key = documentKey(collection, id);
      const entry = state.documents.get(key);

      if (entry?.document.userId === userId) {
        state.documents.delete(key);
      }
    },

    async removeAllByUser(collection: Collection, userId: string) {
      for (const [key, entry] of state.documents.entries()) {
        if (
          key.startsWith(`${collection}:`) &&
          entry.document.userId === userId
        ) {
          state.documents.delete(key);
        }
      }
    },
  };
}
