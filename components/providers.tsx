'use client';

import * as React from 'react';
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps,
} from 'next-themes';

import { CardLibraryProvider } from '@/components/card-library-provider';
import { HomunculusChatProvider } from '@/components/homunculus-chat-provider';
import { TooltipProvider } from '@/components/ui/tooltip';

interface ProvidersProps extends ThemeProviderProps {
  signedIn: boolean;
}

export function Providers({ children, signedIn, ...props }: ProvidersProps) {
  return (
    <NextThemesProvider {...props}>
      <TooltipProvider>
        <CardLibraryProvider signedIn={signedIn}>
          <HomunculusChatProvider>{children}</HomunculusChatProvider>
        </CardLibraryProvider>
      </TooltipProvider>
    </NextThemesProvider>
  );
}
