import { nanoid } from '@/lib/utils';
import { Chat } from '@/components/chat';
import { initCharacterInput } from '@/components/initMessages';

export default function IndexPage() {
  const id = nanoid();

  return (
    <>
      <Chat
        id={id}
        initialInput={initCharacterInput}
      />
      {/* <Chat id={id} /> */}
    </>
  );
}
