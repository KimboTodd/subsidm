// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LoginButton } from './login-button';

const signIn = vi.hoisted(() => vi.fn());

vi.mock('next-auth/react', () => ({ signIn }));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  signIn.mockReset();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('LoginButton', () => {
  it('signs in with Google and uses the default text', async () => {
    await act(async () => root.render(<LoginButton />));

    expect(container.textContent).toContain('Sign in with Google');

    await act(async () => {
      const button = container.querySelector('button');
      if (!button) throw new Error('Missing login button');
      button.click();
    });

    expect(signIn).toHaveBeenCalledWith('google', { callbackUrl: '/' });
  });
});
