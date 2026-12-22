'use server';

import { revalidatePath } from 'next/cache';

import { auth } from '@/auth';
import { toUIMessages } from '@/lib/ai/legacy-messages';
import { type Chat } from '@/lib/Chat';
import { store } from '@/lib/storage';

export async function getChats(userId?: string | null) {
  if (!userId) {
    return [];
  }

  try {
    const chats = await store.listByUser<Chat>('chat', userId);

    return chats.map(chat => ({
      ...chat,
      messages: toUIMessages(chat.messages ?? []),
    }));
  } catch {
    return [];
  }
}

export async function loadChat(id: string) {
  const userId = (await auth())?.user?.id;
  if (!userId || typeof id !== 'string' || !id) return null;

  const chat = await store.get<Chat>('chat', id);
  if (!chat || String(chat.userId) !== userId) return null;

  return {
    id: chat.id,
    title: chat.title,
    messages: toUIMessages(chat.messages ?? []),
  };
}

export async function listChatHistory() {
  const userId = (await auth())?.user?.id;
  if (!userId) return [];

  const chats = await store.listByUser<Chat>('chat', userId);
  return chats.map(({ id, title }) => ({ id, title }));
}

export async function removeChat({ id, path }: { id: string; path: string }) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return {
      error: 'Unauthorized',
    };
  }

  const chat = await store.get<Chat>('chat', id);

  if (!chat || chat.userId !== userId) {
    return {
      error: 'Unauthorized',
    };
  }

  await store.remove('chat', id, userId);

  revalidatePath('/');
  return revalidatePath(path);
}

export async function clearChats() {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      error: 'Unauthorized',
    };
  }

  await store.removeAllByUser('chat', session.user.id);

  revalidatePath('/');
}

export async function getSharedChat(id: string) {
  const chat = await store.get<Chat>('chat', id);

  if (!chat || !chat.sharePath) {
    return null;
  }

  return {
    ...chat,
    messages: toUIMessages(chat.messages ?? []),
  };
}

export async function shareChat(chat: Chat) {
  const session = await auth();

  if (!session?.user?.id || session.user.id !== String(chat.userId)) {
    return {
      error: 'Unauthorized',
    };
  }

  const storedChat = await store.get<Chat>('chat', chat.id);

  if (!storedChat || storedChat.userId !== session.user.id) {
    return {
      error: 'Unauthorized',
    };
  }

  const payload = {
    ...chat,
    sharePath: `/share/${chat.id}`,
  };

  await store.update<Chat>('chat', chat.id, {
    sharePath: payload.sharePath,
  });

  return payload;
}
