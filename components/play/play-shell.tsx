'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import { loadChat } from '@/app/actions/chatActions';
import { HomunculusChat } from '@/components/homunculus-chat';
import { useHomunculusChat } from '@/components/homunculus-chat-provider';
import { CardLibraryContext } from '@/lib/cards/use-card-library';

import { DiceRoller } from './dice-roller';
import { InitiativeDrawer } from './initiative-drawer';
import { PartyOverview } from './party-overview';

export function PlayShell({
  signedIn,
  savedChats,
}: {
  signedIn: boolean;
  savedChats: { id: string; title: string }[];
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const { id, openChat } = useHomunculusChat();
  const router = useRouter();
  const library = useContext(CardLibraryContext);
  const libraryError = library?.status === 'error';

  const close = useCallback(() => {
    request.current += 1;
    setOpen(false);
    setShowHistory(false);
    setLoadingId(null);
    setHistoryError(false);
    trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) close();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      request.current += 1;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [close, open]);

  async function selectChat(id: string) {
    const selection = ++request.current;
    setLoadingId(id);
    setHistoryError(false);
    try {
      const saved = await loadChat(id);
      if (selection !== request.current) return;
      if (saved) {
        openChat(saved);
        setShowHistory(false);
      } else {
        setHistoryError(true);
      }
    } catch {
      if (selection === request.current) setHistoryError(true);
    } finally {
      if (selection === request.current) setLoadingId(null);
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-6 pb-24">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Play</h1>
        {!libraryError && <InitiativeDrawer chatOpen={open} />}
      </header>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem]">
        {libraryError ? (
          <div className="space-y-2">
            <p role="alert">Couldn't load your characters.</p>
            <button
              type="button"
              className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
              onClick={library.retry}
            >
              Retry
            </button>
          </div>
        ) : (
          <PartyOverview />
        )}
        <DiceRoller />
      </div>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="homunculus-drawer"
        className="fixed right-4 bottom-4 z-40 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg"
      >
        Homunculus chat
      </button>
      <aside
        id="homunculus-drawer"
        hidden={!open}
        aria-label="Homunculus chat"
        className="fixed inset-y-0 right-0 z-45 h-dvh w-full overflow-hidden bg-background text-foreground shadow-xl motion-safe:animate-in motion-safe:slide-in-from-right sm:w-[min(60vw,42rem)] sm:border-l"
      >
        {open && (
          <div className="flex h-full flex-col overflow-hidden">
            <div className="flex shrink-0 items-center gap-3 border-b px-4 py-3">
              <h2 className="mr-auto font-semibold">Homunculus chat</h2>
              {signedIn && (
                <button
                  type="button"
                  aria-expanded={showHistory}
                  aria-controls="homunculus-chat-history"
                  onClick={() => {
                    if (!showHistory) router.refresh();
                    setShowHistory(!showHistory);
                  }}
                  className="rounded-md border px-3 py-1.5 text-sm"
                >
                  History
                </button>
              )}
              <button
                type="button"
                onClick={close}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Close
              </button>
            </div>
            {signedIn && (
              <section
                id="homunculus-chat-history"
                hidden={!showHistory}
                aria-label="Chat history"
                className="max-h-[35dvh] shrink-0 overflow-auto border-b px-4 py-3"
              >
                {savedChats.length ? (
                  <ul className="space-y-1">
                    {savedChats.map(saved => (
                      <li key={saved.id}>
                        <button
                          type="button"
                          aria-current={saved.id === id ? 'true' : undefined}
                          onClick={() => void selectChat(saved.id)}
                          disabled={loadingId === saved.id}
                          className="block w-full truncate rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted aria-[current=true]:font-semibold"
                        >
                          {saved.title || 'Untitled chat'}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No chat history
                  </p>
                )}
                {historyError && (
                  <p role="alert" className="mt-2 text-sm text-destructive">
                    Could not load this chat.
                  </p>
                )}
              </section>
            )}
            <HomunculusChat layout="drawer" />
          </div>
        )}
      </aside>
    </section>
  );
}
