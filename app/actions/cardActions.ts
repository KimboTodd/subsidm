'use server';

import { auth } from '@/auth';
import { store } from '@/lib/storage';

import type { CardId, CardSource } from '../../lib/cards/library';
import { parseCard } from '../../lib/cards/registry';
import { createStoreCardLibrary } from '../../lib/cards/store-library';

async function getLibrary() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error('Unauthorized');
  }

  return createStoreCardLibrary(store, userId);
}

export async function listCards() {
  return (await getLibrary()).list();
}

export async function saveCard(card: unknown, source?: CardSource) {
  const library = await getLibrary();
  const parsed = parseCard(card);
  if (!parsed.ok) {
    throw new Error('Invalid card');
  }

  return library.save(parsed.card, source);
}

export async function removeCard(id: string) {
  return (await getLibrary()).remove(id as CardId);
}
