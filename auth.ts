import NextAuth, { type DefaultSession, type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

declare module 'next-auth' {
  interface Session {
    user: { id: string } & DefaultSession['user'];
  }
}

export const authCallbacks = {
  jwt({ token, profile }) {
    const jwt = token as typeof token & {
      id?: string;
      image?: string | null;
    };
    if (profile?.sub) {
      jwt.id = profile.sub;
    }
    if (profile) {
      jwt.image = profile.picture as string | null | undefined;
    }
    return token;
  },
  session({ session, token }) {
    const jwt = token as typeof token & {
      id?: string;
      image?: string | null;
    };
    session.user.id = String(jwt.id ?? token.sub);
    session.user.image = jwt.image;
    return session;
  },
} satisfies NonNullable<NextAuthConfig['callbacks']>;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: process.env.NEXTAUTH_URL ? true : undefined,
  session: {
    strategy: 'jwt',
  },
  callbacks: authCallbacks,
  pages: {
    signIn: '/sign-in',
  },
});
