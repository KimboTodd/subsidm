// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { DiceRoller } from './dice-roller';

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
  vi.unstubAllGlobals();
});

async function render(random: (sides: number) => number) {
  await act(async () => root.render(<DiceRoller random={random} />));
}

function control(label: string) {
  const control = Array.from(container.querySelectorAll('label')).find(
    element => element.textContent?.startsWith(label),
  )?.control;
  if (!(
    control instanceof HTMLInputElement || control instanceof HTMLSelectElement
  ))
    throw new Error(`No control labelled ${label}`);
  return control;
}

async function change(label: string, value: string) {
  const element = control(label);
  await act(async () => {
    if (element instanceof HTMLSelectElement) {
      element.value = value;
      element.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set?.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

async function click(label: string) {
  const button = Array.from(container.querySelectorAll('button')).find(
    button => button.textContent?.trim() === label,
  );
  if (!button) throw new Error(`No button labelled ${label}`);
  await act(async () => button.click());
}

function lastRoll() {
  return container.querySelector('[aria-label="Last roll"]');
}

function dice() {
  return Array.from(lastRoll()?.querySelectorAll('li') ?? [], die =>
    die.textContent?.trim(),
  );
}

function sequence(...values: number[]) {
  return () => {
    const next = values.shift();
    if (next === undefined) throw new Error('Unexpected extra die');
    return next;
  };
}

it('rolls each quick die, applies the modifier, and replaces the previous result', async () => {
  await render(sides => sides);
  expect(lastRoll()).toBeNull();

  for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
    await click(`d${sides}`);
    expect(lastRoll()?.querySelector('output')?.textContent).toBe(
      `Total: ${sides}`,
    );
    expect(dice()).toHaveLength(1);
  }
  await change('Quick dice modifier', '-2');
  await click('d8');
  expect(lastRoll()?.querySelector('output')?.textContent).toBe('Total: 6');
  expect(lastRoll()?.textContent).toContain('Modifier: -2');
  expect(dice()).toEqual(['d8: 8 (kept)']);

  await change('Quick dice modifier', '1.5');
  await click('d8');
  expect(container.querySelector('[role=alert]')?.textContent).toMatch(
    /whole-number modifier/,
  );
  expect(lastRoll()?.querySelector('output')?.textContent).toBe('Total: 6');
});

it('keeps the high or low d20 and marks only a kept natural result', async () => {
  await render(sequence(1, 20, 20, 1, 5));
  await change('Roll mode', 'advantage');
  await click('d20');
  expect(dice()).toEqual([
    'd20: 1 (dropped)',
    expect.stringContaining('Natural 20'),
  ]);
  await change('Roll mode', 'disadvantage');
  await change('Dice expression', 'd20');
  await click('Roll');
  expect(dice()).toEqual([
    'd20: 20 (dropped)',
    expect.stringContaining('Natural 1'),
  ]);
  await click('d6');
  expect(dice()).toEqual(['d6: 5 (kept)']);
});

it('displays kept and dropped dice and uses the expression modifier rather than the quick modifier', async () => {
  await render(sequence(6, 1, 5, 3, 5, 2));
  await change('Quick dice modifier', '9');
  await change('Dice expression', '4d6kh3');
  await click('Roll');
  expect(dice()).toEqual([
    'd6: 6 (kept)',
    'd6: 1 (dropped)',
    'd6: 5 (kept)',
    'd6: 3 (kept)',
  ]);
  expect(lastRoll()?.querySelector('output')?.textContent).toBe('Total: 14');
  await change('Dice expression', '2d6+3');
  await click('Roll');
  expect(lastRoll()?.querySelector('output')?.textContent).toBe('Total: 10');
  expect(lastRoll()?.textContent).toContain('Modifier: +3');
  expect(dice()).toHaveLength(2);
});

it('associates an inline error with an empty or invalid expression and clears it after correction', async () => {
  await render(sequence(4));
  await click('Roll');
  expect(container.querySelector('[role=alert]')?.textContent).toMatch(
    /Enter a dice expression/,
  );
  await change('Dice expression', '4d6kh5');
  await click('Roll');
  const expression = control('Dice expression');
  const alert = container.querySelector('[role=alert]');
  expect(alert?.textContent).toMatch(/no more than you roll/);
  expect(expression.getAttribute('aria-invalid')).toBe('true');
  expect(expression.getAttribute('aria-describedby')).toBe(alert?.id);
  expect(lastRoll()).toBeNull();

  await change('Dice expression', 'd6');
  await click('Roll');
  expect(container.querySelector('[role=alert]')).toBeNull();
  expect(expression.hasAttribute('aria-invalid')).toBe(false);
  expect(lastRoll()?.querySelector('output')?.textContent).toBe('Total: 4');
});
