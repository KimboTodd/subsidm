import { type UIMessage } from 'ai';

export function toUIMessages(messages: unknown[]): UIMessage[] {
  return messages.flatMap(message => {
    if (!message || typeof message !== 'object') {
      return [];
    }

    const storedMessage = message as Record<string, unknown>;

    if (storedMessage.role === 'system') {
      return [];
    }

    if (Array.isArray(storedMessage.parts)) {
      return [storedMessage as unknown as UIMessage];
    }

    if (typeof storedMessage.role !== 'string') {
      return [];
    }

    return [
      {
        id:
          typeof storedMessage.id === 'string'
            ? storedMessage.id
            : crypto.randomUUID(),
        role: storedMessage.role as UIMessage['role'],
        parts: [
          {
            type: 'text',
            text:
              typeof storedMessage.content === 'string'
                ? storedMessage.content
                : '',
          },
        ],
      },
    ];
  });
}
