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
import { BOARD_STORAGE_KEY, loadBoard, pruneBoard } from '@/lib/play/schema';
import type { Board } from '@/lib/play/types';

const BoardContext = createContext<{
  board: Board | null;
  dispatch: Dispatch<BoardAction>;
} | null>(null);

export function BoardProvider({ children }: { children: ReactNode }) {
  const library = useContext(CardLibraryContext);
  const [storedBoard, setBoard] = useState<Board | null>(null);
  const cards = library?.status === 'ready' ? library.cards : null;
  const board = storedBoard && cards ? pruneBoard(storedBoard, cards) : null;

  useEffect(() => {
    if (!cards) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const loaded = loadBoard(
        { getItem: key => window.localStorage.getItem(key) },
        cards,
      );
      setBoard(current => (current ? pruneBoard(current, cards) : loaded));
    });
    return () => {
      active = false;
    };
  }, [cards]);

  useEffect(() => {
    if (!board) return;
    try {
      window.localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
    } catch {
      // The board still works in memory when storage is unavailable.
    }
  }, [board]);

  function dispatch(action: BoardAction) {
    if (!cards) return;
    setBoard(current =>
      current ? boardReducer(pruneBoard(current, cards), action) : current,
    );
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
