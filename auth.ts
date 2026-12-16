import NextAuth, { type DefaultSession } from 'next-auth';
import GitHub from 'next-auth/providers/github';

declare module 'next-auth' {
  interface Session {
    user: { id: string } & DefaultSession['user'];
  }
}

export const {
  handlers,
  auth,
  signIn,
  signOut,
} = NextAuth({
  providers: [GitHub],
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: process.env.NEXTAUTH_URL ? true : undefined,
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    jwt({ token, profile }) {
      const jwt = token as typeof token & {
        id?: string;
        image?: string | null;
      };
      if (profile?.id) {
        jwt.id = String(profile.id);
      }
      if (profile) {
        jwt.image = (profile.avatar_url ?? profile.picture) as
          | string
          | null
          | undefined;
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
  },
  pages: {
    signIn: '/sign-in',
  },
});
