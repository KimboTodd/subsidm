import { type UIMessage } from 'ai';
import Image from 'next/image';
import type { ReactNode } from 'react';
import remarkGfm from 'remark-gfm';

import {
  cardFromToolPart,
  cardToText,
  isCardToolPart,
  type Card,
} from '../lib/cards/registry';
import { cn } from '../lib/utils';

import { CardError, CardSkeleton, FallbackCard } from './cards/card-status';
import { CardView } from './cards/card-view';
import { ChatMessageActions } from './chat-message-actions';
import { HomunculusIcon } from './homunculus-icon';
import { MemoizedReactMarkdown } from './markdown';
import { CodeBlock } from './ui/codeblock';
import { IconUser } from './ui/icons';

export interface ChatMessageProps {
  message: UIMessage;
  userImage?: string | null;
  cardActions?: (
    card: Card,
    source: { messageId: string; toolCallId: string },
  ) => ReactNode;
}

export function ChatMessage({
  message,
  userImage,
  cardActions,
  ...props
}: ChatMessageProps) {
  const isUser = message.role === 'user';
  const blocks: ReactNode[] = [];
  const copyPieces: string[] = [];
  let text = '';

  function flushText() {
    if (!text) return;
    blocks.push(<MessageMarkdown key={blocks.length} content={text} />);
    copyPieces.push(text);
    text = '';
  }

  for (const part of message.parts) {
    if (part.type === 'text') {
      text += part.text;
      continue;
    }

    if (!isCardToolPart(part)) {
      continue;
    }

    const result = cardFromToolPart(part);
    let cardBlock: ReactNode;

    if (result?.ok) {
      flushText();
      copyPieces.push(cardToText(result.card));
      cardBlock = (
        <CardView
          key={part.toolCallId}
          card={result.card}
          actions={cardActions?.(result.card, {
            messageId: message.id,
            toolCallId: part.toolCallId,
          })}
        />
      );
    } else if (result) {
      cardBlock = <FallbackCard key={part.toolCallId} result={result} />;
    } else if (
      part.state === 'input-streaming' ||
      part.state === 'input-available'
    ) {
      cardBlock = <CardSkeleton key={part.toolCallId} />;
    } else if (part.state === 'output-error') {
      cardBlock = (
        <CardError key={part.toolCallId} errorText={part.errorText} />
      );
    }

    if (cardBlock) {
      flushText();
      blocks.push(cardBlock);
    }
  }

  flushText();

  return (
    <div
      className={cn(
        'group relative mb-4 flex items-start',
        isUser ? 'flex-row-reverse pl-6 sm:pl-10' : 'md:-ml-12',
      )}
      {...props}
    >
      <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background shadow-sm select-none">
        {isUser ? (
          userImage ? (
            <Image src={userImage} width={32} height={32} alt="Your avatar" />
          ) : (
            <IconUser aria-label="User" />
          )
        ) : (
          <HomunculusIcon size={32} />
        )}
      </div>
      <div
        className={cn(
          'flex-1 space-y-2 overflow-hidden px-1',
          isUser ? 'mr-4 text-right' : 'ml-4',
        )}
      >
        {blocks}
        <ChatMessageActions content={copyPieces.join('\n\n')} />
      </div>
    </div>
  );
}

function MessageMarkdown({ content }: { content: string }) {
  return (
    <MemoizedReactMarkdown
      className="prose wrap-break-word dark:prose-invert prose-p:leading-relaxed prose-pre:p-0"
      remarkPlugins={[remarkGfm]}
      components={{
        p({ children }) {
          return <p className="mb-2 last:mb-0">{children}</p>;
        },
        code({ className, children, ...props }) {
          const text = String(children);
          if (text.startsWith('▍')) {
            return <span className="mt-1 animate-pulse cursor-default">▍</span>;
          }

          const content = text.replace('`▍`', '▍');
          const match = /language-(\w+)/.exec(className || '');

          if (!match && !content.includes('\n')) {
            return (
              <code className={className} {...props}>
                {content}
              </code>
            );
          }

          return (
            <CodeBlock
              key={Math.random()}
              language={(match && match[1]) || ''}
              value={content.replace(/\n$/, '')}
              {...props}
            />
          );
        },
      }}
    >
      {content}
    </MemoizedReactMarkdown>
  );
}
