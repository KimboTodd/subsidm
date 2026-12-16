'use server';

import { revalidatePath } from 'next/cache';

import { auth } from '@/auth';
import { Character } from '@/lib/Character';
import { store } from '@/lib/storage';
import { nanoid } from '@/lib/utils';

type StoredCharacter = Character & { id: string };

export async function getCharacters(userId?: string | null) {
  if (!userId) {
    return [];
  }

  try {
    return await store.listByUser<StoredCharacter>('character', userId);
  } catch {
    return [];
  }
}

export async function removeCharacter({
  id,
  path,
}: {
  id: string;
  path: string;
}) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return {
      error: 'Unauthorized',
    };
  }

  const character = await store.get<StoredCharacter>('character', id);

  if (!character || character.userId !== userId) {
    return {
      error: 'Unauthorized',
    };
  }

  await store.remove('character', id, userId);

  revalidatePath('/');
  return revalidatePath(path);
}

export async function getSharedCharacter(id: string) {
  const character = await store.get<StoredCharacter>('character', id);

  if (!character || !character.sharePath) {
    return null;
  }

  return character;
}

export async function shareCharacter(character: Character) {
  const session = await auth();
  const id = character.id;

  if (!id || !session?.user?.id || session.user.id !== character.userId) {
    return {
      error: 'Unauthorized',
    };
  }

  const storedCharacter = await store.get<StoredCharacter>('character', id);

  if (!storedCharacter || storedCharacter.userId !== session.user.id) {
    return {
      error: 'Unauthorized',
    };
  }

  const payload = {
    ...character,
    sharePath: `/share/${id}`,
  };

  await store.update<StoredCharacter>('character', id, {
    sharePath: payload.sharePath,
  });

  return payload;
}

export async function saveCharacterToKV(character: Character) {
  const session = await auth();

  if (
    !session?.user?.id ||
    (character.userId && session.user.id !== String(character.userId))
  ) {
    return {
      error: 'Unauthorized',
    };
  }

  const id = character.id ?? nanoid();
  const existingCharacter = await store.get<StoredCharacter>('character', id);

  if (existingCharacter && existingCharacter.userId !== session.user.id) {
    return {
      error: 'Unauthorized',
    };
  }

  const payload = {
    ...character,
    id,
    userId: session.user.id,
    sharePath: `/share/${id}`,
  };

  await store.put('character', payload);
  return payload;
}
