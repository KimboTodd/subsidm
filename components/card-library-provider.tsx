'use client';

import type { ReactNode } from 'react';

import {
  CardLibraryContext,
  useCardLibrary,
} from '@/lib/cards/use-card-library';

export function CardLibraryProvider({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  const library = useCardLibrary(signedIn);

  return (
    <CardLibraryContext.Provider value={library}>
      {children}
    </CardLibraryContext.Provider>
  );
}
