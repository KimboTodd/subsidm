'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import { listChatHistory, loadChat } from '@/app/actions/chatActions';
import { HomunculusChat } from '@/components/homunculus-chat';
import { useHomunculusChat } from '@/components/homunculus-chat-provider';
import { HomunculusIcon } from '@/components/homunculus-icon';
import { CardLibraryContext } from '@/lib/cards/use-card-library';

import { DiceRoller } from './dice-roller';
import { InitiativeDrawer } from './initiative-drawer';
import { PartyOverview } from './party-overview';

export function PlayShell({ signedIn }: { signedIn: boolean }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [savedChats, setSavedChats] = useState<{ id: string; title: string }[]>(
    [],
  );
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const { id, openChat } = useHomunculusChat();
  const library = useContext(CardLibraryContext);
  const libraryError = library?.status === 'error';

  const closeHistory = useCallback(() => {
    request.current += 1;
    setShowHistory(false);
    setHistoryLoading(false);
    setLoadingId(null);
    setHistoryError(false);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    closeHistory();
    trigger.current?.focus();
  }, [closeHistory]);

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

  async function toggleHistory() {
    if (showHistory) {
      closeHistory();
      return;
    }

    const selection = ++request.current;
    setShowHistory(true);
    setHistoryLoading(true);
    setHistoryError(false);
    setSavedChats([]);
    try {
      const chats = await listChatHistory();
      if (selection === request.current) setSavedChats(chats);
    } catch {
      if (selection === request.current) setHistoryError(true);
    } finally {
      if (selection === request.current) setHistoryLoading(false);
    }
  }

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
        aria-label="Homunculus chat"
        className="fixed right-4 bottom-4 z-40 rounded-full bg-background p-1 shadow-lg ring-1 ring-border"
      >
        <HomunculusIcon size={44} className="rounded-full" />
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
              <h2 className="mr-auto">
                <HomunculusIcon size={32} className="rounded-full" />
                <span className="sr-only">Homunculus chat</span>
              </h2>
              {signedIn && (
                <button
                  type="button"
                  aria-expanded={showHistory}
                  aria-controls="homunculus-chat-history"
                  onClick={() => void toggleHistory()}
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
                {historyLoading ? (
                  <output className="text-sm text-muted-foreground">
                    Loading chat history…
                  </output>
                ) : savedChats.length ? (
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
                ) : !historyError ? (
                  <p className="text-sm text-muted-foreground">
                    No chat history
                  </p>
                ) : null}
                {historyError && (
                  <p role="alert" className="mt-2 text-sm text-destructive">
                    {savedChats.length
                      ? 'Could not load this chat.'
                      : 'Could not load chat history.'}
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
