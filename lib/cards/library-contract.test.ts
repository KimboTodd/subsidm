import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listCards, removeCard, saveCard } from '../../app/actions/cardActions';
import { createMemoryStore } from '../storage/memory';
import type {
  Collection,
  DocumentStore,
  StoredDocument,
} from '../storage/types';
import { createBrowserCardLibrary } from './browser-library';
import { cardFixtures } from './fixtures';
import { itemCard } from './kinds/item';
import { npcCard } from './kinds/npc';
import { ruleCard } from './kinds/rule';
import type { CardId, CardLibrary, CardSource } from './library';
import type { Card } from './registry';
import { createStoreCardLibrary } from './store-library';

const item = {
  kind: itemCard.kind,
  version: itemCard.version,
  data: cardFixtures.item,
} satisfies Card;

const npc = {
  kind: npcCard.kind,
  version: npcCard.version,
  data: cardFixtures.npc,
} satisfies Card;

const rule = {
  kind: ruleCard.kind,
  version: ruleCard.version,
  data: cardFixtures.rule,
} satisfies Card;

const source: CardSource = {
  chatId: 'chat-1',
  messageId: 'message-1',
  toolCallId: 'call-1',
};

function createFakeStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null,
    removeItem: key => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const store = createMemoryStore();
const browser = createFakeStorage();

describe.each([
  { adapter: 'store', create: () => createStoreCardLibrary(store, 'u1') },
  { adapter: 'browser', create: () => createBrowserCardLibrary(browser) },
])('$adapter card library', ({ create }) => {
  let library: CardLibrary;

  beforeEach(async () => {
    await store.removeAllByUser('card', 'u1');
    browser.clear();
    library = create();
  });

  afterEach(() => vi.restoreAllMocks());

  it('round-trips saved cards through a new library instance', async () => {
    const saved = await library.save(item, source);

    expect(saved).toMatchObject({ ...item, source });
    expect(await create().list()).toEqual([saved]);
  });

  it('round-trips a saved rule card through a new library instance', async () => {
    const saved = await library.save(rule, source);

    expect(saved).toMatchObject({
      ...rule,
      title: 'Grappled [Condition]',
      source,
    });
    expect(await create().list()).toEqual([saved]);
  });

  it('derives the title from the card data', async () => {
    const card = { ...item, data: { ...item.data, name: 'A new dagger' } };

    expect((await library.save(card)).title).toBe('A new dagger');
  });

  it('returns the existing card for a repeated tool-call id', async () => {
    const saved = await library.save(item, source);
    const repeated = await library.save(npc, {
      ...source,
      messageId: 'another-message',
    });

    expect(repeated).toEqual(saved);
    expect(await library.list()).toEqual([saved]);
  });

  it('coalesces concurrent saves for the same tool-call id', async () => {
    const [first, second] = await Promise.all([
      library.save(item, source),
      create().save(item, source),
    ]);

    expect(second).toEqual(first);
    expect(await library.list()).toEqual([first]);
  });

  it('lists the newest cards first', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(10);
    const first = await library.save(item);
    now.mockReturnValue(20);
    const second = await library.save(npc);

    expect(await library.list()).toEqual([second, first]);
  });

  it('removes an existing card and ignores an unknown id', async () => {
    const saved = await library.save(item);
    await library.remove('unknown' as CardId);
    expect(await library.list()).toEqual([saved]);

    await library.remove(saved.id);
    expect(await library.list()).toEqual([]);
  });
});

it('isolates users of the same store', async () => {
  const first = createStoreCardLibrary(store, 'first');
  const second = createStoreCardLibrary(store, 'second');
  const firstCard = await first.save(item, source);
  const secondCard = await second.save(item, source);

  expect(secondCard.id).not.toBe(firstCard.id);
  expect(await first.list()).toEqual([firstCard]);
  expect(await second.list()).toEqual([secondCard]);
});

it('re-parses stored account cards and normalizes their title', async () => {
  const memory = createMemoryStore();
  const userId = 'store-normalization';
  const saved = await createStoreCardLibrary(memory, userId).save(item);
  const wrappedStore: DocumentStore = {
    ...memory,
    async listByUser<T extends StoredDocument>(
      collection: Collection,
      requestedUserId: string,
    ) {
      if (collection === 'card' && requestedUserId === userId) {
        return [
          { ...saved, title: 404 },
          { ...saved, id: 'unknown-kind', kind: 'removed-kind' },
        ] as unknown as T[];
      }

      return memory.listByUser<T>(collection, requestedUserId);
    },
  };

  const cards = await createStoreCardLibrary(wrappedStore, userId).list();

  expect(cards).toHaveLength(1);
  expect(cards[0]).toMatchObject({ ...saved, title: '404' });
});

describe('browser storage', () => {
  it('skips corrupt entries and entries of unknown kinds', async () => {
    const storage = createFakeStorage();
    const library = createBrowserCardLibrary(storage);
    const saved = await library.save(item);

    storage.setItem(
      'subsidm:cards',
      JSON.stringify([
        saved,
        '{',
        { ...saved, data: {} },
        { ...saved, kind: 'removed-kind' },
      ]),
    );

    expect(await library.list()).toEqual([saved]);
  });

  it('ignores malformed storage JSON', async () => {
    const storage = createFakeStorage();
    storage.setItem('subsidm:cards', '{');

    expect(await createBrowserCardLibrary(storage).list()).toEqual([]);
  });
});

const auth = vi.hoisted(() => vi.fn());
vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/storage', async () => {
  const { createMemoryStore } = await import('../storage/memory');
  return { store: createMemoryStore() };
});

describe('card server actions', () => {
  beforeEach(() => auth.mockReset());

  it('rejects unsigned requests', async () => {
    auth.mockResolvedValue(null);

    await expect(listCards()).rejects.toThrow('Unauthorized');
    await expect(saveCard(item)).rejects.toThrow('Unauthorized');
    await expect(removeCard('unknown')).rejects.toThrow('Unauthorized');
  });

  it('rejects invalid card data', async () => {
    auth.mockResolvedValue({ user: { id: 'action-user' } });

    await expect(saveCard({ ...item, data: {} })).rejects.toThrow(
      'Invalid card',
    );
  });

  it('ignores attempts to remove another user’s card', async () => {
    auth.mockResolvedValue({ user: { id: 'owner' } });
    const saved = await saveCard(item);

    auth.mockResolvedValue({ user: { id: 'other-user' } });
    await removeCard(saved.id);

    auth.mockResolvedValue({ user: { id: 'owner' } });
    expect(await listCards()).toEqual([saved]);
  });
});
