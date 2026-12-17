import { type UIMessage } from 'ai';
import type { ReactNode } from 'react';
import remarkGfm from 'remark-gfm';

import {
  CARD_TOOL_PREFIX,
  cardFromToolPart,
  cardToText,
  type Card,
} from '../lib/cards/registry';
import { cn } from '../lib/utils';

import { CardError, CardSkeleton, FallbackCard } from './cards/card-status';
import { CardView } from './cards/card-view';
import { ChatMessageActions } from './chat-message-actions';
import { MemoizedReactMarkdown } from './markdown';
import { CodeBlock } from './ui/codeblock';
import { IconOpenAI, IconUser } from './ui/icons';

export interface ChatMessageProps {
  message: UIMessage;
  cardActions?: (
    card: Card,
    source: { messageId: string; toolCallId: string },
  ) => ReactNode;
}

export function ChatMessage({
  message,
  cardActions,
  ...props
}: ChatMessageProps) {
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

    if (
      !part.type.startsWith(`tool-${CARD_TOOL_PREFIX}`) ||
      !('toolCallId' in part)
    ) {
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
      className={cn('group relative mb-4 flex items-start md:-ml-12')}
      {...props}
    >
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md border shadow-sm select-none',
          message.role === 'user'
            ? 'bg-background'
            : 'bg-primary text-primary-foreground',
        )}
      >
        {message.role === 'user' ? <IconUser /> : <IconOpenAI />}
      </div>
      <div className="ml-4 flex-1 space-y-2 overflow-hidden px-1">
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
