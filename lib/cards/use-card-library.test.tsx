// @vitest-environment jsdom

import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { cardFixtures } from './fixtures';
import { createSavedCard } from './store-library';
import { useCardLibrary } from './use-card-library';

const { list, save, toastError } = vi.hoisted(() => ({
  list: vi.fn(),
  save: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('@/app/actions/cardActions', () => ({
  listCards: list,
  saveCard: save,
  removeCard: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ toast: { error: toastError } }));

const character = {
  kind: 'character',
  version: 1,
  data: cardFixtures.character,
} as const;
const saved = createSavedCard(character, 'user');
const failure = new Error('Unavailable');
let root: Root;
let container: HTMLDivElement;
let library: ReturnType<typeof useCardLibrary>;

function Probe() {
  const current = useCardLibrary(true);
  useEffect(() => {
    library = current;
  }, [current]);
  return null;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function mount() {
  await act(async () => root.render(<Probe />));
}

async function advance(ms: number) {
  await act(async () => vi.advanceTimersByTimeAsync(ms));
}

it('retries a transient card load failure after 500 ms without a toast', async () => {
  list.mockRejectedValueOnce(failure).mockResolvedValue([saved]);
  await mount();
  await advance(499);
  expect(library.status).toBe('loading');
  expect(list).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(library).toMatchObject({ status: 'ready', cards: [saved] });
  expect(toastError).not.toHaveBeenCalled();
});

it('reports the final failure once and loads cards on manual retry', async () => {
  list.mockRejectedValue(failure);
  await mount();
  await advance(1999);
  expect(list).toHaveBeenCalledTimes(2);
  expect(library.status).toBe('loading');
  expect(toastError).not.toHaveBeenCalled();
  await advance(1);
  expect(library).toMatchObject({ status: 'error', cards: [] });
  expect(list).toHaveBeenCalledTimes(3);
  expect(toastError).toHaveBeenCalledExactlyOnceWith(
    'Could not load saved cards.',
  );

  let finishRetry!: (cards: (typeof saved)[]) => void;
  list.mockReturnValueOnce(
    new Promise(resolve => {
      finishRetry = resolve;
    }),
  );
  await act(async () => library.retry());
  expect(library.status).toBe('loading');
  await act(async () => finishRetry([saved]));
  expect(library).toMatchObject({ status: 'ready', cards: [saved] });
});

it('rejects a save waiting on a failed library load', async () => {
  list.mockRejectedValue(failure);
  await mount();
  const rejected = library.save(character).catch((error: unknown) => error);
  await advance(2000);
  expect(await rejected).toBe(failure);
  expect(save).not.toHaveBeenCalled();
  expect(list).toHaveBeenCalledTimes(3);
});
