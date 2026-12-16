import { describe, expect, it } from 'vitest';

import { toUIMessages } from './legacy-messages';

describe('toUIMessages', () => {
  it('converts legacy message content to a text part', () => {
    expect(
      toUIMessages([{ id: 'message-1', role: 'user', content: 'Hello' }])
    ).toEqual([
      {
        id: 'message-1',
        role: 'user',
        parts: [{ type: 'text', text: 'Hello' }],
      },
    ]);
  });

  it('drops system messages', () => {
    expect(
      toUIMessages([{ role: 'system', content: 'Instructions' }])
    ).toEqual([]);
  });

  it('passes messages with parts through unchanged', () => {
    const message = {
      id: 'message-1',
      role: 'assistant',
      parts: [{ type: 'text', text: 'Hello' }],
    };

    expect(toUIMessages([message])[0]).toBe(message);
  });

  it('generates an id for legacy messages without one', () => {
    const [message] = toUIMessages([
      { role: 'assistant', content: 'Hello' },
    ]);

    expect(message.id).toBeTruthy();
    expect(message.parts).toEqual([{ type: 'text', text: 'Hello' }]);
  });
});
