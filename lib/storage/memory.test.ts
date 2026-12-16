import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMemoryStore } from './memory';

interface TestDocument {
  id: string;
  userId: string;
  title: string;
  description?: string;
}

describe('createMemoryStore', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('round-trips documents', async () => {
    const store = createMemoryStore();
    const document: TestDocument = {
      id: 'round-trip',
      userId: 'round-trip-user',
      title: 'A saved chat',
    };

    await store.put('chat', document);

    await expect(store.get<TestDocument>('chat', document.id)).resolves.toEqual(
      document
    );
  });

  it('lists only the requested user’s documents newest first', async () => {
    const store = createMemoryStore();
    vi.useFakeTimers();

    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
    await store.put('chat', {
      id: 'old',
      userId: 'list-user',
      title: 'Old',
    });
    vi.setSystemTime(new Date('2025-01-01T00:00:01Z'));
    await store.put('chat', {
      id: 'new',
      userId: 'list-user',
      title: 'New',
    });
    await store.put('chat', {
      id: 'other',
      userId: 'different-user',
      title: 'Other',
    });

    await expect(store.listByUser<TestDocument>('chat', 'list-user')).resolves
      .toMatchObject([{ id: 'new' }, { id: 'old' }]);
  });

  it('merges updates without changing list order', async () => {
    const store = createMemoryStore();
    vi.useFakeTimers();

    vi.setSystemTime(new Date('2025-02-01T00:00:00Z'));
    await store.put('chat', {
      id: 'first',
      userId: 'update-user',
      title: 'First',
      description: 'Keep this',
    });
    vi.setSystemTime(new Date('2025-02-01T00:00:01Z'));
    await store.put('chat', {
      id: 'second',
      userId: 'update-user',
      title: 'Second',
    });
    vi.setSystemTime(new Date('2025-02-01T00:00:02Z'));
    await store.update<TestDocument>('chat', 'first', { title: 'Updated' });

    await expect(
      store.get<TestDocument>('chat', 'first')
    ).resolves.toEqual({
      id: 'first',
      userId: 'update-user',
      title: 'Updated',
      description: 'Keep this',
    });
    await expect(
      store.listByUser<TestDocument>('chat', 'update-user')
    ).resolves.toMatchObject([{ id: 'second' }, { id: 'first' }]);
  });

  it('removes a document for its owner', async () => {
    const store = createMemoryStore();
    const document: TestDocument = {
      id: 'remove',
      userId: 'remove-user',
      title: 'Remove me',
    };

    await store.put('chat', document);
    await store.remove('chat', document.id, document.userId);

    await expect(store.get<TestDocument>('chat', document.id)).resolves.toBe(
      null
    );
  });

  it('removes all documents for one user without affecting others', async () => {
    const store = createMemoryStore();

    await store.put('chat', {
      id: 'remove-all-one',
      userId: 'remove-all-user',
      title: 'Remove',
    });
    await store.put('chat', {
      id: 'remove-all-two',
      userId: 'remove-all-user',
      title: 'Remove too',
    });
    await store.put('chat', {
      id: 'keep',
      userId: 'other-user',
      title: 'Keep',
    });

    await store.removeAllByUser('chat', 'remove-all-user');

    await expect(
      store.listByUser<TestDocument>('chat', 'remove-all-user')
    ).resolves.toEqual([]);
    await expect(
      store.get<TestDocument>('chat', 'keep')
    ).resolves.toMatchObject({ id: 'keep', userId: 'other-user' });
  });
});
