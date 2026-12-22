import { type UIMessage } from 'ai';

import { Separator } from '@/components/ui/separator';
import { SaveCardButton } from '@/components/cards/save-card-button';
import { ChatMessage } from '@/components/chat-message';

export interface ChatList {
  messages: UIMessage[];
  chatId?: string;
  userImage?: string | null;
}

export function ChatList({ messages, chatId, userImage }: ChatList) {
  if (!messages.length) {
    return null;
  }

  return (
    <div className="relative mx-auto max-w-2xl px-4">
      {messages.map((message, index) => (
        <div key={index}>
          <ChatMessage
            message={message}
            userImage={userImage}
            cardActions={
              chatId
                ? (card, source) => (
                    <SaveCardButton
                      card={card}
                      source={{ chatId, ...source }}
                    />
                  )
                : undefined
            }
          />
          {index < messages.length - 1 && (
            <Separator className="my-4 md:my-8" />
          )}
        </div>
      ))}
    </div>
  );
}
