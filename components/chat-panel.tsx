import { type ChatStatus, type UIMessage } from 'ai';

import { Button } from '@/components/ui/button';
import { PromptForm } from '@/components/prompt-form';
import { ButtonScrollToBottom } from '@/components/button-scroll-to-bottom';
import { IconRefresh, IconStop, IconUserPlus } from '@/components/ui/icons';
import { FooterText } from '@/components/footer';

export interface ChatPanelProps {
  status: ChatStatus;
  stop: () => void;
  regenerate: () => void | Promise<void>;
  sendMessage: (message: { text: string }) => void | Promise<void>;
  messages: UIMessage[];
  input: string;
  setInput: (value: string) => void;
  saveCharacter: (message?: UIMessage) => void | Promise<void>;
}

export function ChatPanel({
  status,
  stop,
  regenerate,
  sendMessage,
  saveCharacter,
  input,
  setInput,
  messages,
}: ChatPanelProps) {
  const isGenerating = status === 'streaming' || status === 'submitted';

  return (
    <div className="fixed inset-x-0 bottom-0 bg-linear-to-b from-muted/10 from-10% to-muted/30 to-50%">
      <ButtonScrollToBottom />
      <div className="mx-auto sm:max-w-2xl sm:px-4">
        <div className="flex h-10 items-center justify-center">
          {isGenerating ? (
            <Button
              variant="outline"
              onClick={() => stop()}
              className="bg-background"
            >
              <IconStop className="mr-2" />
              Stop generating
            </Button>
          ) : (
            messages?.length > 1 && (
              <>
                <Button
                  variant="outline"
                  onClick={() => regenerate()}
                  className="bg-background"
                >
                  <IconRefresh className="mr-2" />
                  Regenerate response
                </Button>

                <Button
                  variant="outline"
                  onClick={() => {
                    const lastAssistantMessage = [...messages]
                      .reverse()
                      .find(message => message.role === 'assistant');
                    void saveCharacter(lastAssistantMessage);
                  }}
                  className="bg-background"
                >
                  <IconUserPlus className="mr-2" />
                  Save Character
                </Button>
              </>
            )
          )}
        </div>
        <div className="space-y-0 border-t bg-background px-4 py-2 shadow-lg sm:space-y-4 sm:rounded-t-xl sm:border md:py-4">
          <PromptForm
            onSubmit={value => sendMessage({ text: value })}
            input={input}
            setInput={setInput}
            isLoading={isGenerating}
          />
          <FooterText className="hidden sm:block" />
        </div>
      </div>
    </div>
  );
}
