import { Redis } from '@upstash/redis';
import { createUpstashStore } from './upstash';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  hgetall: vi.fn(),
  zrange: vi.fn(),
  pipelineHgetall: vi.fn(),
  pipelineHset: vi.fn(),
  pipelineZadd: vi.fn(),
  pipelineExec: vi.fn(),
}));

vi.mock('@upstash/redis', () => ({
  Redis: vi.fn(function RedisMock() {
    return {
      hgetall: mocks.hgetall,
      zrange: mocks.zrange,
      pipeline: vi.fn(() => ({
        hgetall: mocks.pipelineHgetall,
        hset: mocks.pipelineHset,
        zadd: mocks.pipelineZadd,
        exec: mocks.pipelineExec,
      })),
    };
  }),
}));

interface TestDocument {
  id: string;
  userId: string;
  title: string;
}

const numericUserIdDocument = {
  id: 'c1',
  userId: 12345,
  title: 'A saved chat',
};

describe('createUpstashStore', () => {
  beforeEach(() => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example.test');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.clearAllMocks();
    mocks.hgetall.mockResolvedValue(numericUserIdDocument);
    mocks.zrange.mockResolvedValue(['chat:c1']);
    mocks.pipelineExec.mockResolvedValue([numericUserIdDocument]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('times out listing requests without imposing a deadline on chat persistence', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    try {
      const store = createUpstashStore();
      await store.get<TestDocument>('chat', 'c1');
      await store.put('chat', { id: 'c1', userId: '12345' });

      expect(Redis).toHaveBeenCalledExactlyOnceWith({
        url: 'https://redis.example.test',
        token: 'token',
      });
      expect(mocks.hgetall).toHaveBeenCalledExactlyOnceWith('chat:c1');
      expect(mocks.pipelineHset).toHaveBeenCalledExactlyOnceWith('chat:c1', {
        id: 'c1',
        userId: '12345',
      });

      const { calls, results } = vi.mocked(Redis).mock;
      const writer = results[0]?.value;
      writer.readYourWritesSyncToken = 'latest-write';
      await store.listByUser<TestDocument>('card', '12345');
      expect(calls).toHaveLength(2);
      expect(mocks.zrange).toHaveBeenCalledExactlyOnceWith(
        'user:card:12345',
        0,
        -1,
        { rev: true },
      );
      expect(mocks.zrange.mock.contexts[0]).toBe(results[1]?.value);
      expect(results[1]?.value.readYourWritesSyncToken).toBe('latest-write');
      const options = calls[1]?.[0];
      expect(options).toMatchObject({ retry: { retries: 1 } });
      if (
        !options ||
        !('signal' in options) ||
        typeof options.signal !== 'function'
      ) {
        throw new Error('Expected a per-request signal factory');
      }
      expect(options.signal()).not.toBe(options.signal());
      expect(timeout.mock.calls).toEqual([[5_000], [5_000]]);
    } finally {
      timeout.mockRestore();
    }
  });

  it('normalizes owner IDs when reading a document', async () => {
    const store = createUpstashStore();

    await expect(store.get<TestDocument>('chat', 'c1')).resolves.toEqual({
      id: 'c1',
      userId: '12345',
      title: 'A saved chat',
    });
  });

  it('includes documents when listing with the normalized owner ID', async () => {
    const store = createUpstashStore();

    await expect(
      store.listByUser<TestDocument>('chat', '12345'),
    ).resolves.toEqual([
      {
        id: 'c1',
        userId: '12345',
        title: 'A saved chat',
      },
    ]);
  });
});
