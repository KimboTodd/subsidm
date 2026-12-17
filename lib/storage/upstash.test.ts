import { createUpstashStore } from './upstash';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  hgetall: vi.fn(),
  zrange: vi.fn(),
  pipelineHgetall: vi.fn(),
  pipelineExec: vi.fn(),
}));

vi.mock('@upstash/redis', () => ({
  Redis: vi.fn(function RedisMock() {
    return {
      hgetall: mocks.hgetall,
      zrange: mocks.zrange,
      pipeline: vi.fn(() => ({
        hgetall: mocks.pipelineHgetall,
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
