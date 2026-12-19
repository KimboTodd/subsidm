'use client';

import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';
import { ChatList } from '@/components/chat-list';
import { ChatPanel } from '@/components/chat-panel';
import { EmptyScreen } from '@/components/empty-screen';
import { ChatScrollAnchor } from '@/components/chat-scroll-anchor';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from './ui/button';
import {
  type SavedConversation,
  useHomunculusChat,
} from './homunculus-chat-provider';
import { Input } from './ui/input';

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
      <PreviewTokenDialog layout={layout} />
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

function PreviewTokenDialog({ layout }: { layout: ChatLayout }) {
  const {
    previewToken,
    previewTokenDialog,
    setPreviewTokenDialog,
    savePreviewToken,
  } = useHomunculusChat();
  const [draftToken, setDraftToken] = useState<string | null>(null);

  const tokenInput = (
    <Input
      value={draftToken ?? previewToken ?? ''}
      type="password"
      placeholder="OpenAI API key"
      onChange={e => setDraftToken(e.target.value)}
    />
  );
  const save = () => savePreviewToken(draftToken ?? previewToken ?? '');

  if (layout === 'drawer') {
    return (
      previewTokenDialog && (
        <section aria-label="Preview token" className="space-y-2 border-b p-4">
          <p className="text-sm">Enter your OpenAI key to use this preview.</p>
          <div className="flex items-center gap-2">
            {tokenInput}
            <Button onClick={save}>Save Token</Button>
            <Button
              variant="outline"
              onClick={() => setPreviewTokenDialog(false)}
            >
              Dismiss
            </Button>
          </div>
        </section>
      )
    );
  }

  return (
    <Dialog open={previewTokenDialog} onOpenChange={setPreviewTokenDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enter your OpenAI Key</DialogTitle>
          <DialogDescription>
            If you have not obtained your OpenAI API key, you can do so by{' '}
            <a href="https://platform.openai.com/signup/" className="underline">
              signing up
            </a>{' '}
            on the OpenAI website. This is only necessary for preview
            environments so that the open source community can test the app. The
            token will be saved to your browser&apos;s local storage under the
            name <code className="font-mono">ai-token</code>.
          </DialogDescription>
        </DialogHeader>
        {tokenInput}
        <DialogFooter className="items-center">
          <Button onClick={save}>Save Token</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
