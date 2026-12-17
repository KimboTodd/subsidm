import { Chat } from '@/components/chat';
import { initCharacterInput } from '@/components/initMessages';

export default function IndexPage() {
  const id = crypto.randomUUID();

  return <Chat key={id} id={id} initialInput={initCharacterInput} />;
}
