'use client';

import { Chat, useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { z } from 'zod';

import { useLocalStorage } from '@/lib/hooks/use-local-storage';

import { initCharacterInput } from './initMessages';

export interface SavedConversation {
  id: string;
  messages: UIMessage[];
}

type ChatContext = Pick<
  ReturnType<typeof useChat>,
  'id' | 'messages' | 'status' | 'sendMessage' | 'regenerate' | 'stop'
> & {
  input: string;
  setInput: (value: string) => void;
  previewToken: string | null;
  savePreviewToken: (value: string) => void;
  previewTokenDialog: boolean;
  setPreviewTokenDialog: (open: boolean) => void;
  openChat: (saved: SavedConversation) => void;
  startNewChat: () => void;
};

const HomunculusChatContext = createContext<ChatContext | null>(null);
const previewTokenSchema = z.string().nullable();

export function HomunculusChatProvider({ children }: { children: ReactNode }) {
  const [previewToken, setPreviewToken] = useLocalStorage<string | null>(
    'ai-token',
    null,
    previewTokenSchema,
  );
  const [previewTokenDialog, setPreviewTokenDialog] = useState(
    process.env.VERCEL_ENV === 'preview',
  );
  const [transport] = useState(
    () => new DefaultChatTransport({ api: '/api/chat' }),
  );
  const [chat, setChat] = useState(
    () => new Chat({ id: crypto.randomUUID(), transport }),
  );
  const activeChat = useRef(chat);
  const [input, setInput] = useState(initCharacterInput);
  const conversation = useChat({ chat });

  const openChat = useCallback(
    (saved: SavedConversation) => {
      if (saved.id === activeChat.current.id) return;
      void activeChat.current.stop();
      const next = new Chat({ ...saved, transport });
      activeChat.current = next;
      setChat(next);
      setInput('');
    },
    [transport],
  );

  const startNewChat = useCallback(() => {
    openChat({ id: crypto.randomUUID(), messages: [] });
    setInput(initCharacterInput);
  }, [openChat]);

  function savePreviewToken(value: string) {
    setPreviewToken(value);
    setPreviewTokenDialog(false);
  }

  return (
    <HomunculusChatContext.Provider
      value={{
        ...conversation,
        sendMessage: message =>
          conversation.sendMessage(message, { body: { previewToken } }),
        regenerate: () => conversation.regenerate({ body: { previewToken } }),
        input,
        setInput,
        previewToken,
        savePreviewToken,
        previewTokenDialog,
        setPreviewTokenDialog,
        openChat,
        startNewChat,
      }}
    >
      {children}
    </HomunculusChatContext.Provider>
  );
}

export function useHomunculusChat() {
  const value = useContext(HomunculusChatContext);
  if (!value) throw new Error('Homunculus chat requires its provider.');
  return value;
}
