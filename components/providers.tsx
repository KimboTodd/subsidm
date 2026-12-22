'use client';

import * as React from 'react';
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from 'next-themes';

import { CardLibraryProvider } from '@/components/card-library-provider';
import { HomunculusChatProvider } from '@/components/homunculus-chat-provider';
import { BoardProvider } from '@/components/play/board-provider';
import { TooltipProvider } from '@/components/ui/tooltip';

interface ProvidersProps extends ThemeProviderProps {
  signedIn: boolean;
  userImage?: string | null;
}

export function Providers({
  children,
  signedIn,
  userImage,
  ...props
}: ProvidersProps) {
  return (
    <NextThemesProvider {...props}>
      <TooltipProvider>
        <CardLibraryProvider signedIn={signedIn}>
          <HomunculusChatProvider userImage={userImage}>
            <BoardProvider>{children}</BoardProvider>
          </HomunculusChatProvider>
        </CardLibraryProvider>
      </TooltipProvider>
    </NextThemesProvider>
  );
}
