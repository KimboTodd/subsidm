import { getChats } from '@/app/actions/chatActions';
import { auth } from '@/auth';
import { PlayShell } from '@/components/play/play-shell';

export default async function PlayPage() {
  const session = await auth();
  const savedChats = session?.user ? await getChats(session.user.id) : [];

  return (
    <PlayShell
      signedIn={!!session?.user}
      savedChats={savedChats.map(({ id, title }) => ({
        id,
        title,
      }))}
    />
  );
}
