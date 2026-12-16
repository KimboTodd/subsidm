export type Collection = 'chat' | 'character' | 'card';

export interface StoredDocument {
  id: string;
  userId: string;
}

export interface DocumentStore {
  get<T extends StoredDocument>(
    collection: Collection,
    id: string,
  ): Promise<T | null>;
  put<T extends StoredDocument>(collection: Collection, doc: T): Promise<void>;
  update<T extends StoredDocument>(
    collection: Collection,
    id: string,
    patch: Partial<T>,
  ): Promise<void>;
  listByUser<T extends StoredDocument>(
    collection: Collection,
    userId: string,
  ): Promise<T[]>;
  remove(collection: Collection, id: string, userId: string): Promise<void>;
  removeAllByUser(collection: Collection, userId: string): Promise<void>;
}
