import type { UIMessage } from 'ai';

import { cardFromToolPart } from '../cards/registry';

export function hasAssistantContent(message: UIMessage): boolean {
  return (
    message.role === 'assistant' &&
    message.parts.some(
      part =>
        (part.type === 'text' && part.text.trim().length > 0) ||
        cardFromToolPart(part)?.ok,
    )
  );
}
