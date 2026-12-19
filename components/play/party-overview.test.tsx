// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { CardLibraryProvider } from '@/components/card-library-provider';
import { createBrowserCardLibrary } from '@/lib/cards/browser-library';
import { cardFixtures } from '@/lib/cards/fixtures';
import { BOARD_STORAGE_KEY, emptyBoard, parseBoard } from '@/lib/play/schema';
import { seedVitals } from '@/lib/play/vitals';

import { BoardProvider } from './board-provider';
import { PartyOverview } from './party-overview';

vi.mock('@/app/actions/cardActions', () => ({
  listCards: vi.fn(),
  removeCard: vi.fn(),
  saveCard: vi.fn(),
}));

const character = {
  kind: 'character',
  version: 1,
  data: cardFixtures.character,
} as const;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function render() {
  await act(async () =>
    root.render(
      <CardLibraryProvider signedIn={false}>
        <BoardProvider>
          <PartyOverview />
        </BoardProvider>
      </CardLibraryProvider>,
    ),
  );
}

async function reload() {
  await act(async () => root.unmount());
  root = createRoot(container);
  await render();
}

function field<T extends HTMLInputElement | HTMLSelectElement>(name: string) {
  const label = Array.from(container.querySelectorAll('label')).find(label =>
    label.textContent?.trim().startsWith(name),
  );
  if (!label?.control) throw new Error(`No control labelled ${name}`);
  return label.control as T;
}

async function click(name: string) {
  const button = Array.from(container.querySelectorAll('button')).find(
    button =>
      (button.getAttribute('aria-label') ?? button.textContent?.trim()) ===
      name,
  );
  if (!button) throw new Error(`No button labelled ${name}`);
  await act(async () => button.click());
}

function readSavedBoard() {
  return parseBoard(
    JSON.parse(localStorage.getItem(BOARD_STORAGE_KEY) ?? 'null'),
  );
}

it('adds saved characters, opens their cards, and restores changed vitals after reload', async () => {
  const saved = await createBrowserCardLibrary().save(character);
  await render();
  field<HTMLSelectElement>('Saved character').value = saved.id;
  await click('Add to party');
  expect(container.textContent).toContain('AC 12');
  expect(field('Current HP').value).toBe('7');
  expect(field('Max HP').value).toBe('7');
  expect(field('Temp HP').value).toBe('0');

  expect(container.textContent).not.toContain(character.data.bio);
  await click(character.data.name);
  expect(container.textContent).toContain(character.data.bio);

  field('HP amount').value = '4';
  await click('Damage');
  expect(field('Current HP').value).toBe('3');
  field('HP amount').value = '2';
  await click('Heal');
  expect(field('Current HP').value).toBe('5');
  await act(async () => {
    const conditions = container.querySelector('details');
    if (conditions) conditions.open = true;
    field<HTMLInputElement>('poisoned').click();
  });
  await act(async () => field<HTMLInputElement>('Concentration').click());
  expect(container.querySelector('summary')?.textContent).toContain('poisoned');
  expect(readSavedBoard().party).toEqual([
    {
      cardId: saved.id,
      vitals: {
        ...seedVitals(character.data),
        hp: { current: 5, max: 7, temp: 0 },
        conditions: ['poisoned'],
        concentrating: true,
      },
    },
  ]);

  await reload();
  expect(field('Current HP').value).toBe('5');
  expect(container.querySelector('summary')?.textContent).toContain('poisoned');
  expect(field<HTMLInputElement>('Concentration').checked).toBe(true);
  await click(`Remove ${character.data.name} from party`);
  expect(container.textContent).toContain('No party members yet.');
  expect(readSavedBoard().party).toEqual([]);
});

it('prunes unavailable characters from the overview without deleting their stored vitals', async () => {
  const library = createBrowserCardLibrary();
  const saved = await library.save(character);
  const deleted = await library.save({
    ...character,
    data: { ...character.data, name: 'Deleted character' },
  });
  localStorage.setItem(
    BOARD_STORAGE_KEY,
    JSON.stringify({
      ...emptyBoard(),
      party: [saved, deleted].map(card => ({
        cardId: card.id,
        vitals: seedVitals(character.data),
      })),
    }),
  );
  await library.remove(deleted.id);
  await render();

  expect(container.textContent).toContain(character.data.name);
  expect(container.querySelectorAll('button[aria-label^="Remove "]')).toHaveLength(
    1,
  );
  expect(readSavedBoard().party.map(member => member.cardId)).toEqual([
    saved.id,
    deleted.id,
  ]);
});

it('preserves stored vitals for party members missing from the browser library', async () => {
  const saved = await createBrowserCardLibrary().save(character);
  const missingCardId = 'missing-character' as typeof saved.id;
  const missingVitals = {
    ...seedVitals(character.data),
    hp: { current: 2, max: 7, temp: 1 },
    conditions: ['poisoned'],
    exhaustion: 2,
  };
  localStorage.setItem(
    BOARD_STORAGE_KEY,
    JSON.stringify({
      ...emptyBoard(),
      party: [
        { cardId: saved.id, vitals: seedVitals(character.data) },
        { cardId: missingCardId, vitals: missingVitals },
      ],
    }),
  );

  await render();

  expect(container.textContent).toContain(character.data.name);
  expect(container.querySelectorAll('button[aria-label^="Remove "]')).toHaveLength(
    1,
  );
  field('HP amount').value = '2';
  await click('Damage');

  const storedParty = readSavedBoard().party;
  expect(storedParty.map(member => member.cardId)).toEqual([
    saved.id,
    missingCardId,
  ]);
  expect(
    storedParty.find(member => member.cardId === missingCardId)?.vitals,
  ).toEqual(missingVitals);
});

it('lets the DM fill in missing card vitals and rejects invalid direct edits', async () => {
  const saved = await createBrowserCardLibrary().save({
    ...character,
    data: { ...character.data, armorClass: undefined, maxHp: undefined },
  });
  await render();
  field<HTMLSelectElement>('Saved character').value = saved.id;
  await click('Add to party');
  expect(field('Max HP').value).toBe('');
  expect(field('AC').value).toBe('');

  async function edit(label: string, value: string) {
    const input = field<HTMLInputElement>(label);
    await act(async () => {
      input.focus();
      input.value = value;
      input.blur();
    });
  }

  await edit('AC', '14');
  await edit('Max HP', '9');
  expect(field('Current HP').value).toBe('9');
  await edit('Current HP', '10');
  expect(field('Current HP').value).toBe('9');
  await edit('Current HP', '8');
  await edit('Temp HP', '2');
  await act(async () => {
    const select = field<HTMLSelectElement>('Exhaustion');
    select.value = '3';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(readSavedBoard().party[0]?.vitals).toMatchObject({
    ac: 14,
    hp: { current: 8, max: 9, temp: 2 },
    exhaustion: 3,
  });
});

it('starts an empty party when storage contains an unreadable board', async () => {
  localStorage.setItem(BOARD_STORAGE_KEY, '{');
  await render();
  expect(container.textContent).toContain('Save a character card in Prep');
  expect(localStorage.getItem(BOARD_STORAGE_KEY)).toBe(
    JSON.stringify(emptyBoard()),
  );
});
