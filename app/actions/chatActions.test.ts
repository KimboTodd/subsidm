import { expect, it, vi } from 'vitest';

import { loadChat } from './chatActions';

const { auth, get } = vi.hoisted(() => ({ auth: vi.fn(), get: vi.fn() }));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/storage', () => ({ store: { get } }));

it('returns only conversation data for the signed-in owner', async () => {
  auth.mockResolvedValue({ user: { id: 'owner' } });
  const messages = [
    { id: 'message', role: 'user', parts: [{ type: 'text', text: 'Hello.' }] },
  ];
  get.mockResolvedValue({
    id: 'chat',
    title: 'Notes',
    userId: 'owner',
    messages,
  });

  expect(await loadChat('chat')).toEqual({
    id: 'chat',
    title: 'Notes',
    messages,
  });
});

it('returns null when signed out, when a chat belongs to someone else, or when it is missing', async () => {
  auth
    .mockResolvedValueOnce(null)
    .mockResolvedValue({ user: { id: 'another-user' } });
  get
    .mockResolvedValueOnce({ id: 'chat', userId: 'owner', messages: [] })
    .mockResolvedValue(null);

  expect(await loadChat('chat')).toBeNull();
  expect(await loadChat('chat')).toBeNull();
  expect(await loadChat('missing')).toBeNull();
});
