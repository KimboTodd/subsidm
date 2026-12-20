import { describe, expect, it, vi } from 'vitest';

vi.mock('next-auth', () => ({
  default: vi.fn(() => ({
    handlers: { GET: vi.fn(), POST: vi.fn() },
    auth: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
  })),
}));

import { authCallbacks } from './auth';

const googlePicture = 'https://lh3.googleusercontent.com/a/x';

describe('authCallbacks', () => {
  it('stores the Google profile subject and picture on the token', async () => {
    const callback = authCallbacks.jwt;
    const token = await callback({
      token: { sub: 'session-sub' },
      profile: { sub: '123', picture: googlePicture },
    } as unknown as Parameters<typeof callback>[0]);

    expect(token).toMatchObject({ id: '123', image: googlePicture });
  });

  it('maps token identity and picture onto the session user', async () => {
    const callback = authCallbacks.session;
    const session = await callback({
      session: {
        user: {
          id: '',
          name: 'Google User',
          email: 'user@example.com',
          image: null,
        },
        expires: '2026-01-01T00:00:00.000Z',
      },
      token: { sub: '123', id: '123', image: googlePicture },
    } as unknown as Parameters<typeof callback>[0]);

    expect(session.user).toMatchObject({ id: '123', image: googlePicture });
  });
});
