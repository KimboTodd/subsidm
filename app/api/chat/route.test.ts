import { expect, it, vi } from 'vitest';

import { memoryRules, rules } from '@/lib/rules';
import { rulesTools } from '@/lib/rules/tool';

import { POST } from './route';

const { auth, streamText } = vi.hoisted(() => ({
  auth: vi.fn(),
  streamText: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/rules', () => ({
  memoryRules: { search: vi.fn() },
  rules: { search: vi.fn() },
}));
vi.mock('@/lib/rules/tool', () => ({ rulesTools: vi.fn(() => ({})) }));
vi.mock(import('ai'), async importOriginal => ({
  ...(await importOriginal()),
  streamText,
}));

it.each([
  { session: null, source: memoryRules },
  { session: { user: { id: 'player' } }, source: rules },
])(
  'selects a rule source for session $session',
  async ({ session, source }) => {
    auth.mockResolvedValue(session);
    streamText.mockReturnValue({
      toUIMessageStreamResponse: () => new Response(),
    });

    await POST(
      new Request('http://localhost/api/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: [] }),
      }),
    );

    expect(vi.mocked(rulesTools).mock.lastCall?.[0]).toBe(source);
  },
);
