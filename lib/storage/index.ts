import { createMemoryStore } from './memory';
import { createUpstashStore } from './upstash';
import { type DocumentStore } from './types';

const redisUrl =
  process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const redisToken =
  process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const hasRedisConfig = Boolean(redisUrl && redisToken);
const globalForStorage = globalThis as typeof globalThis & {
  __subsidmWarnedAboutMemoryStore?: boolean;
};

if (!hasRedisConfig && !globalForStorage.__subsidmWarnedAboutMemoryStore) {
  console.warn(
    'Upstash Redis is not configured; using in-memory storage. Data will not persist.',
  );
  globalForStorage.__subsidmWarnedAboutMemoryStore = true;
}

export const store: DocumentStore = hasRedisConfig
  ? createUpstashStore()
  : createMemoryStore();
