'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const modes = [
  { href: '/', label: 'Prep' },
  { href: '/play', label: 'Play' },
] as const;

export function PrepPlaySwitch() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="DM mode"
      className="flex gap-1 rounded-lg border bg-background p-1"
    >
      {modes.map(({ href, label }) => {
        const active =
          pathname === href || (href === '/' && pathname.startsWith('/chat/'));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'rounded-md px-3 py-1 text-sm font-medium',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
