import React from 'react';

import { cn } from '@/lib/utils';
import { ExternalLink } from '@/components/external-link';
import { SRD_URL } from '@/lib/rules/attribution';

export function FooterText({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      className={cn(
        'px-2 text-center text-xs leading-normal text-muted-foreground',
        className,
      )}
      {...props}
    >
      Rules from the{' '}
      <ExternalLink href={SRD_URL}>SRD 5.2.1 · CC-BY-4.0</ExternalLink>.
    </p>
  );
}
