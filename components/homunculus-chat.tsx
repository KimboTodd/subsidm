'use client';

import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';
import { ChatList } from '@/components/chat-list';
import { ChatPanel } from '@/components/chat-panel';
import { EmptyScreen } from '@/components/empty-screen';
import { ChatScrollAnchor } from '@/components/chat-scroll-anchor';
import {
  type SavedConversation,
  useHomunculusChat,
} from './homunculus-chat-provider';

export type ChatLayout = 'page' | 'drawer';

export function HomunculusChat({
  layout,
  savedChat,
}: {
  layout: ChatLayout;
  savedChat?: SavedConversation;
}) {
  const {
    id,
    userImage,
    messages,
    status,
    stop,
    regenerate,
    sendMessage,
    input,
    setInput,
    openChat,
  } = useHomunculusChat();
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const isDrawer = layout === 'drawer';
  const pendingChat = savedChat && savedChat.id !== id ? savedChat : null;
  const displayedMessages = pendingChat?.messages ?? messages;
  const isGenerating = status === 'streaming' || status === 'submitted';

  useEffect(() => {
    if (savedChat) openChat(savedChat);
  }, [savedChat, openChat]);

  useEffect(() => {
    atBottom.current = true;
  }, [id]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (isDrawer && scroller && atBottom.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [id, isDrawer, messages]);

  return (
    <>
      <div
        ref={scrollRef}
        className={cn(
          'pt-4',
          isDrawer
            ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 sm:px-10'
            : 'pb-50 md:pt-10',
        )}
        onScroll={
          isDrawer
            ? event => {
                const { scrollTop, scrollHeight, clientHeight } =
                  event.currentTarget;
                atBottom.current =
                  scrollHeight - scrollTop - clientHeight <= 32;
              }
            : undefined
        }
      >
        {displayedMessages.length > 0 ? (
          <>
            <ChatList
              messages={displayedMessages}
              chatId={pendingChat?.id ?? id}
              userImage={userImage}
            />
            {!isDrawer && (
              <ChatScrollAnchor
                trackVisibility={!pendingChat && isGenerating}
              />
            )}
          </>
        ) : (
          <EmptyScreen setInput={setInput} />
        )}
      </div>
      {!pendingChat && (
        <ChatPanel
          layout={layout}
          status={status}
          stop={stop}
          regenerate={regenerate}
          sendMessage={sendMessage}
          messages={messages}
          input={input}
          setInput={setInput}
        />
      )}
    </>
  );
}
