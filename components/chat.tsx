'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';

import { cn, nanoid } from '@/lib/utils';
import { type Character } from '@/lib/Character';
import { ChatList } from '@/components/chat-list';
import { ChatPanel } from '@/components/chat-panel';
import { EmptyScreen } from '@/components/empty-screen';
import { ChatScrollAnchor } from '@/components/chat-scroll-anchor';
import { useLocalStorage } from '@/lib/hooks/use-local-storage';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { saveCharacterToKV } from '@/app/actions/characterActions';
import { getSession } from 'next-auth/react';

const IS_PREVIEW = process.env.VERCEL_ENV === 'preview';
export interface ChatProps extends React.ComponentProps<'div'> {
  initialMessages?: UIMessage[];
  initialInput?: string;
  id?: string;
}

const saveCharacter = async (message?: UIMessage) => {
  if (!message || message.role !== 'assistant') {
    toast.error("Couldn't find a character in that reply");
    return;
  }

  const content = message.parts
    .flatMap(part => (part.type === 'text' ? [part.text] : []))
    .join('');
  let characterJson: Record<string, any>;

  try {
    const characterString = content.substring(
      content.indexOf('{'),
      content.lastIndexOf('}') + 1
    );
    characterJson = JSON.parse(characterString);

    if (
      !characterJson ||
      typeof characterJson !== 'object' ||
      Array.isArray(characterJson)
    ) {
      throw new Error('Invalid character');
    }
  } catch {
    toast.error("Couldn't find a character in that reply");
    return;
  }

  if (!characterJson.id) {
    characterJson.id = nanoid();
  }

  const session = await getSession();

  if (session) {
    const savedCharacter = await saveCharacterToKV(characterJson as Character);
    console.log('savedCharacter to kv', savedCharacter);
  } else {
    const characters = JSON.parse(localStorage.getItem('characters') || '[]');
    const characterIndex = characters.findIndex(
      (character: any) => character.id === characterJson.id
    );
    if (characterIndex === -1) {
      characters.push(characterJson);
    } else {
      characters[characterIndex] = characterJson;
    }

    localStorage.setItem('characters', JSON.stringify(characters));
    console.log('saved to local storage', characters);
  }
};

export function Chat({
  id,
  initialMessages,
  initialInput,
  className,
}: ChatProps) {
  const [chatId] = useState(() => id ?? nanoid());
  const [previewToken, setPreviewToken] = useLocalStorage<string | null>(
    'ai-token',
    null
  );
  const [previewTokenDialog, setPreviewTokenDialog] = useState(IS_PREVIEW);
  const [previewTokenInput, setPreviewTokenInput] = useState(
    previewToken ?? ''
  );
  const [input, setInput] = useState(initialInput ?? '');
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        body: { id: chatId, previewToken },
      }),
    [chatId, previewToken]
  );
  const { messages, sendMessage, regenerate, stop, status } = useChat({
    id: chatId,
    messages: initialMessages,
    transport,
  });
  const isGenerating = status === 'streaming' || status === 'submitted';

  return (
    <>
      <div className={cn('pb-[200px] pt-4 md:pt-10', className)}>
        {messages.length > 0 ? (
          <>
            <ChatList messages={messages} />
            <ChatScrollAnchor trackVisibility={isGenerating} />
          </>
        ) : (
          <EmptyScreen setInput={setInput} />
        )}
      </div>
      <ChatPanel
        status={status}
        stop={stop}
        regenerate={regenerate}
        sendMessage={sendMessage}
        saveCharacter={saveCharacter}
        messages={messages}
        input={input}
        setInput={setInput}
      />

      <Dialog open={previewTokenDialog} onOpenChange={setPreviewTokenDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter your OpenAI Key</DialogTitle>
            <DialogDescription>
              If you have not obtained your OpenAI API key, you can do so by{' '}
              <a
                href="https://platform.openai.com/signup/"
                className="underline"
              >
                signing up
              </a>{' '}
              on the OpenAI website. This is only necessary for preview
              environments so that the open source community can test the app.
              The token will be saved to your browser&apos;s local storage under
              the name <code className="font-mono">ai-token</code>.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={previewTokenInput}
            placeholder="OpenAI API key"
            onChange={e => setPreviewTokenInput(e.target.value)}
          />
          <DialogFooter className="items-center">
            <Button
              onClick={() => {
                setPreviewToken(previewTokenInput);
                setPreviewTokenDialog(false);
              }}
            >
              Save Token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
