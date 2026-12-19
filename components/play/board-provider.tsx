'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';

import { CardLibraryContext } from '@/lib/cards/use-card-library';
import { boardReducer, type BoardAction } from '@/lib/play/board';
import { BOARD_STORAGE_KEY, pruneBoard, readBoard } from '@/lib/play/schema';
import type { Board } from '@/lib/play/types';

const BoardContext = createContext<{
  board: Board | null;
  dispatch: Dispatch<BoardAction>;
} | null>(null);

export function BoardProvider({ children }: { children: ReactNode }) {
  const library = useContext(CardLibraryContext);
  const [storedBoard, setStoredBoard] = useState<Board | null>(null);
  const libraryReady = library?.status === 'ready';
  const cards = libraryReady ? library.cards : null;
  const board = storedBoard && cards ? pruneBoard(storedBoard, cards) : null;

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setStoredBoard(
        readBoard({ getItem: key => window.localStorage.getItem(key) }),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!storedBoard || !libraryReady) return;
    try {
      window.localStorage.setItem(
        BOARD_STORAGE_KEY,
        JSON.stringify(storedBoard),
      );
    } catch {
      // The board still works in memory when storage is unavailable.
    }
  }, [storedBoard, libraryReady]);

  function dispatch(action: BoardAction) {
    if (!cards) return;
    setStoredBoard(current => {
      if (!current) return current;
      const visible = pruneBoard(current, cards);
      const next = boardReducer(visible, action);
      const shown = new Set(visible.party.map(member => member.cardId));
      const hidden = current.party.filter(member => !shown.has(member.cardId));
      return { ...next, party: [...next.party, ...hidden] };
    });
  }

  return (
    <BoardContext.Provider value={{ board, dispatch }}>
      {children}
    </BoardContext.Provider>
  );
}

export function useBoard() {
  const context = useContext(BoardContext);
  if (!context) throw new Error('useBoard requires a BoardProvider');
  return context;
}
