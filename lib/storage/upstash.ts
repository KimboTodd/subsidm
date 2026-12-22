import { Redis } from '@upstash/redis';

import {
  type Collection,
  type DocumentStore,
  type StoredDocument,
} from './types';

function documentKey(collection: Collection, id: string) {
  return `${collection}:${id}`;
}

function userIndexKey(collection: Collection, userId: string) {
  return `user:${collection}:${userId}`;
}

function normalizeDocument<T extends StoredDocument>(
  document: Record<string, unknown> | null,
): T | null {
  if (!document) {
    return null;
  }

  return {
    ...document,
    id: String(document.id),
    userId: String(document.userId),
  } as T;
}

export function createUpstashStore(): DocumentStore {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    throw new Error('Upstash Redis URL and token are required.');
  }

  const redis = new Redis({ url, token });

  return {
    async get<T extends StoredDocument>(collection: Collection, id: string) {
      const document = await redis.hgetall<Record<string, unknown>>(
        documentKey(collection, id),
      );

      return normalizeDocument<T>(document);
    },

    async put<T extends StoredDocument>(collection: Collection, doc: T) {
      const key = documentKey(collection, doc.id);
      const pipeline = redis.pipeline();
      pipeline.hset(key, doc as unknown as Record<string, unknown>);
      pipeline.zadd(userIndexKey(collection, doc.userId), {
        score: Date.now(),
        member: key,
      });
      await pipeline.exec();
    },

    async update<T extends StoredDocument>(
      collection: Collection,
      id: string,
      patch: Partial<T>,
    ) {
      await redis.hset(
        documentKey(collection, id),
        patch as Record<string, unknown>,
      );
    },

    async listByUser<T extends StoredDocument>(
      collection: Collection,
      userId: string,
    ) {
      const listing = new Redis({
        url,
        token,
        retry: { retries: 1 },
        signal: () => AbortSignal.timeout(5_000),
      });
      listing.readYourWritesSyncToken = redis.readYourWritesSyncToken;
      const indexKey = userIndexKey(collection, userId);
      const keys = await listing.zrange<string[]>(indexKey, 0, -1, {
        rev: true,
      });
      if (keys.length === 0) {
        return [];
      }

      const pipeline = listing.pipeline();

      for (const key of keys) {
        pipeline.hgetall(key);
      }

      const documents = (await pipeline.exec()) as Array<Record<
        string,
        unknown
      > | null>;

      return documents
        .map(document => normalizeDocument<T>(document))
        .filter(
          (document): document is T =>
            document !== null && String(document.userId) === String(userId),
        );
    },

    async remove(collection: Collection, id: string, userId: string) {
      const key = documentKey(collection, id);
      const document = await redis.hgetall<Record<string, unknown>>(key);

      if (!document || String(document.userId) !== String(userId)) {
        return;
      }

      const pipeline = redis.pipeline();
      pipeline.del(key);
      pipeline.zrem(userIndexKey(collection, userId), key);
      await pipeline.exec();
    },

    async removeAllByUser(collection: Collection, userId: string) {
      const indexKey = userIndexKey(collection, userId);
      const keys = await redis.zrange<string[]>(indexKey, 0, -1);
      if (keys.length === 0) {
        return;
      }

      const pipeline = redis.pipeline();

      for (const key of keys) {
        pipeline.del(key);
        pipeline.zrem(indexKey, key);
      }

      await pipeline.exec();
    },
  };
}
