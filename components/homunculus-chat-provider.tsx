'use client';

import { Chat, useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { initCharacterInput } from './initMessages';

export interface SavedConversation {
  id: string;
  messages: UIMessage[];
}

type ChatContext = Pick<
  ReturnType<typeof useChat>,
  'id' | 'messages' | 'status' | 'sendMessage' | 'regenerate' | 'stop'
> & {
  userImage?: string | null;
  input: string;
  setInput: (value: string) => void;
  openChat: (saved: SavedConversation) => void;
  startNewChat: () => void;
};

const HomunculusChatContext = createContext<ChatContext | null>(null);

export function HomunculusChatProvider({
  children,
  userImage,
}: {
  children: ReactNode;
  userImage?: string | null;
}) {
  const [transport] = useState(
    () => new DefaultChatTransport({ api: '/api/chat' }),
  );
  const [chat, setChat] = useState(
    () => new Chat({ id: crypto.randomUUID(), transport }),
  );
  const activeChat = useRef(chat);
  const [input, setInput] = useState(initCharacterInput);
  const conversation = useChat({ chat });

  useEffect(() => {
    try {
      localStorage.removeItem('ai-token');
    } catch {
      // Storage may be blocked by browser settings.
    }
  }, []);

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

  return (
    <HomunculusChatContext.Provider
      value={{
        ...conversation,
        userImage,
        input,
        setInput,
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
