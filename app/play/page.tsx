import { auth } from '@/auth';
import { PlayShell } from '@/components/play/play-shell';

export default async function PlayPage() {
  const session = await auth();
  return <PlayShell signedIn={!!session?.user} />;
}
