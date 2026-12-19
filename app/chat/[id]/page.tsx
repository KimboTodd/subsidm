import { type Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { auth } from '@/auth';
import { loadChat } from '@/app/actions/chatActions';
import { HomunculusChat } from '@/components/homunculus-chat';

export interface ChatPageProps {
  params: Promise<{
    id: string;
  }>;
}

export async function generateMetadata({
  params,
}: ChatPageProps): Promise<Metadata> {
  const { id } = await params;
  const chat = await loadChat(id);
  return chat ? { title: chat.title.toString().slice(0, 50) } : {};
}

export default async function ChatPage({ params }: ChatPageProps) {
  const { id } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect(`/sign-in?next=/chat/${id}`);
  }

  const chat = await loadChat(id);

  if (!chat) {
    notFound();
  }

  return (
    <HomunculusChat
      layout="page"
      savedChat={{ id: chat.id, messages: chat.messages }}
    />
  );
}
