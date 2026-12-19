import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from 'ai';

import { auth } from '@/auth';
import { chatProviderOptions, getChatModel } from '@/lib/ai/model';
import { SYSTEM_PROMPT } from '@/lib/ai/prompts';
import { hasAssistantContent } from '@/lib/ai/reply';
import { cardTools } from '@/lib/cards/tools';
import { type Chat } from '@/lib/Chat';
import { memoryRules, rules } from '@/lib/rules';
import { rulesTools } from '@/lib/rules/tool';
import { store } from '@/lib/storage';

export async function POST(req: Request) {
  const json = await req.json();
  const { previewToken } = json;
  const messages = (json.messages as UIMessage[]).filter(
    message => message.role !== 'system',
  );
  const id = typeof json.id === 'string' ? json.id : crypto.randomUUID();
  const session = await auth();
  const title =
    messages
      .find(message => message.role === 'user')
      ?.parts.flatMap(part => (part.type === 'text' ? [part.text] : []))
      .join('')
      .slice(0, 100) ?? '';

  const result = streamText({
    model: getChatModel({ openaiApiKey: previewToken }),
    providerOptions: chatProviderOptions,
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
    tools: { ...cardTools(), ...rulesTools(session ? rules : memoryRules) },
    stopWhen: stepCountIs(3),
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    async onFinish({ messages: completedMessages, isAborted }) {
      const lastMessage = completedMessages[completedMessages.length - 1];
      if (isAborted || !lastMessage || !hasAssistantContent(lastMessage)) {
        return;
      }

      const userId = session?.user.id;
      if (userId) {
        const createdAt = Date.now();
        const path = `/chat/${id}`;
        const payload = {
          id,
          title,
          userId,
          createdAt,
          path,
          messages: completedMessages,
        };
        const existing = await store.get<Chat>('chat', id);

        if (existing && existing.userId !== userId) {
          return;
        }

        await store.put('chat', payload);
      }
    },
  });
}
