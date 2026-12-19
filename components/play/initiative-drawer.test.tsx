// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { CardLibraryProvider } from '@/components/card-library-provider';
import { createBrowserCardLibrary } from '@/lib/cards/browser-library';
import { cardFixtures } from '@/lib/cards/fixtures';
import { BOARD_STORAGE_KEY, emptyBoard, parseBoard } from '@/lib/play/schema';
import { applyDamage, seedVitals } from '@/lib/play/vitals';

import { BoardProvider } from './board-provider';
import { InitiativeDrawer } from './initiative-drawer';
import { PartyOverview } from './party-overview';

vi.mock('@/app/actions/cardActions', () => ({
  listCards: vi.fn(),
  removeCard: vi.fn(),
  saveCard: vi.fn(),
}));

const character = cardFixtures.character;
let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function render() {
  const card = await createBrowserCardLibrary().save({
    kind: 'character',
    version: 1,
    data: character,
  });
  localStorage.setItem(
    BOARD_STORAGE_KEY,
    JSON.stringify({
      ...emptyBoard(),
      party: [
        { cardId: card.id, vitals: applyDamage(seedVitals(character), 2) },
      ],
    }),
  );
  await act(async () =>
    root.render(
      <CardLibraryProvider signedIn={false}>
        <BoardProvider>
          <InitiativeDrawer random={() => 10} />
          <PartyOverview />
        </BoardProvider>
      </CardLibraryProvider>,
    ),
  );
}

function button(name: string) {
  const result = Array.from(container.querySelectorAll('button')).find(
    element =>
      (element.getAttribute('aria-label') ?? element.textContent?.trim()) ===
      name,
  );
  if (!result) throw new Error(`Missing button: ${name}`);
  return result;
}

async function click(name: string) {
  await act(async () => button(name).click());
}

function input(label: string, scope: ParentNode = container) {
  const element = Array.from(scope.querySelectorAll('label')).find(
    entry => entry.textContent?.trim() === label,
  )?.control;
  if (!(element instanceof HTMLInputElement))
    throw new Error(`Missing input: ${label}`);
  return element;
}

function drawer() {
  return container.querySelector<HTMLElement>(
    '[aria-label="Initiative drawer"]',
  )!;
}

function rows() {
  return Array.from(drawer().querySelectorAll('li'));
}

function board() {
  return parseBoard(
    JSON.parse(localStorage.getItem(BOARD_STORAGE_KEY) ?? 'null'),
  );
}

it('adds the party and a hidden monster, rolls both sources, and lets the DM type and reorder a tie', async () => {
  await render();
  expect(drawer().hidden).toBe(true);
  await click('Start combat');
  expect(drawer().hidden).toBe(false);
  expect(drawer().textContent).toContain('No combatants yet.');
  await click('Add party');
  expect(button('Add party').disabled).toBe(true);
  input('Monster or NPC', drawer()).value = 'Goblin';
  input('Initiative bonus', drawer()).value = '3';
  input('AC', drawer()).value = '13';
  input('Max HP', drawer()).value = '8';
  await act(async () => input('Hidden', drawer()).click());
  await click('Add combatant');
  expect(rows()[0].textContent).toContain(character.name);
  expect(rows()[1].textContent).toContain('Goblin');
  expect(rows()[1].textContent).toContain('AC 13');
  expect(rows()[1].textContent).toContain('HP 8/8');
  expect(input('Hidden', rows()[1]).checked).toBe(true);
  await act(async () => input('Hidden', rows()[1]).click());
  expect(input('Hidden', rows()[1]).checked).toBe(false);

  await click('Roll all unrolled');
  expect(rows()[0].textContent).toContain('Goblin');
  expect(input('Initiative for Goblin').value).toBe('13');
  expect(input(`Initiative for ${character.name}`).value).toBe('12');
  await act(async () => {
    const initiative = input('Initiative for Goblin');
    initiative.focus();
    initiative.value = '12';
    initiative.blur();
  });
  expect(rows()[0].textContent).toContain(character.name);
  await click('Move Goblin up');
  expect(rows()[0].textContent).toContain('Goblin');
  await click('Move Goblin down');
  expect(rows()[0].textContent).toContain(character.name);
  await click('Remove Goblin from combat');
  expect(rows()).toHaveLength(1);
});

it('wraps rounds in both directions, collapses without ending, and preserves party HP when combat ends', async () => {
  await render();
  await click('Start combat');
  await click('Add party');
  input('Monster or NPC', drawer()).value = 'Owl';
  await click('Add combatant');
  await click('Next turn');
  expect(rows()[0].getAttribute('aria-current')).toBe('step');
  await click('Next turn');
  expect(rows()[1].getAttribute('aria-current')).toBe('step');
  await click('Next turn');
  expect(drawer().querySelector('output')?.textContent).toBe('Round 2');
  expect(rows()[0].getAttribute('aria-current')).toBe('step');
  await click('Previous turn');
  expect(drawer().querySelector('output')?.textContent).toBe('Round 1');
  expect(rows()[1].getAttribute('aria-current')).toBe('step');
  await click('Collapse');
  expect(drawer().hidden).toBe(true);
  await click('Open initiative');
  expect(rows()[1].getAttribute('aria-current')).toBe('step');
  await click('End combat');
  expect(drawer().hidden).toBe(true);
  expect(board().combat).toBeNull();
  expect(input('Current HP').value).toBe('5');
  await click('Start combat');
  expect(rows()).toHaveLength(0);
});

it('rejects a blank combatant name', async () => {
  await render();
  await click('Start combat');
  input('Monster or NPC', drawer()).value = '   ';
  await click('Add combatant');
  expect(drawer().querySelector('[role=alert]')?.textContent).toContain(
    'Enter a name',
  );
  expect(rows()).toHaveLength(0);
});
