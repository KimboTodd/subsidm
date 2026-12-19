import * as React from 'react';
import Link from 'next/link';

import { auth } from '@/auth';
import { clearChats } from '@/app/actions/chatActions';
import { Sidebar } from '@/components/sidebar';
import { SavedCards } from '@/components/saved-cards';
import { SidebarList } from '@/components/sidebar-list';
import { IconNextChat, IconSeparator } from '@/components/ui/icons';
import { SidebarFooter } from '@/components/sidebar-footer';
import { ThemeToggle } from '@/components/theme-toggle';
import { ClearHistory } from '@/components/clear-history';
import { UserMenu } from '@/components/user-menu';
import { LoginButton } from '@/components/login-button';
import { PrepPlaySwitch } from '@/components/prep-play-switch';

export async function Header() {
  const session = await auth();
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between border-b bg-linear-to-b from-background/10 via-background/50 to-background/80 px-4 backdrop-blur-xl">
      <div className="flex items-center">
        <Sidebar>
          <div className="max-h-[45%] shrink-0 overflow-auto">
            <SavedCards />
          </div>
          {session?.user && (
            <React.Suspense fallback={<div className="flex-1 overflow-auto" />}>
              <SidebarList userId={session?.user?.id} />
            </React.Suspense>
          )}
          <SidebarFooter className="mt-auto">
            <ThemeToggle />
            {session?.user && <ClearHistory clearChats={clearChats} />}
          </SidebarFooter>
        </Sidebar>
        {!session?.user && (
          <Link href="/" target="_blank" rel="nofollow">
            <IconNextChat className="mr-2 size-6 dark:hidden" inverted />
            <IconNextChat className="mr-2 hidden size-6 dark:block" />
          </Link>
        )}
        <div className="flex items-center">
          <IconSeparator className="size-6 text-muted-foreground/50" />
          {session?.user ? (
            <UserMenu user={session.user} />
          ) : (
            <LoginButton
              variant="link"
              showGithubIcon={false}
              text="Login"
              className="-ml-2"
            />
          )}
        </div>
      </div>
      <PrepPlaySwitch />
      {/* TODO: sign up? */}
      {/* <div className="flex items-center justify-end space-x-2">
        <a
          target="_blank"
          href="https://github.com/vercel/nextjs-ai-chatbot/"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          <IconGitHub />
          <span className="ml-2 hidden md:flex">GitHub</span>
        </a>
        <a
          href="https://github.com/vercel/nextjs-ai-chatbot/"
          target="_blank"
          className={cn(buttonVariants())}
        >
          <IconVercel className="mr-2" />
          <span className="hidden sm:block">Deploy to Vercel</span>
          <span className="sm:hidden">Deploy</span>
        </a>
      </div> */}
    </header>
  );
}
