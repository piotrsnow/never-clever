import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { getCollections, ensureIndexes } from './mongodb';

export const authOptions = {
  session: { strategy: 'jwt' },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: '/login',
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
    CredentialsProvider({
      name: 'Email & password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        await ensureIndexes();
        const { users } = await getCollections();
        const user = await users.findOne({
          email: credentials.email.toLowerCase().trim(),
        });
        if (!user || !user.passwordHash) return null;
        const ok = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!ok) return null;
        return {
          id: String(user._id),
          email: user.email,
          name: user.name || user.email.split('@')[0],
          image: user.image || null,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        await ensureIndexes();
        const { users } = await getCollections();
        if (account?.provider === 'google' && user?.email) {
          await users.updateOne(
            { email: user.email.toLowerCase() },
            {
              $setOnInsert: {
                email: user.email.toLowerCase(),
                provider: 'google',
                createdAt: new Date(),
              },
              $set: {
                name: user.name || profile?.name || null,
                image: user.image || profile?.picture || null,
                lastLoginAt: new Date(),
              },
            },
            { upsert: true },
          );
        }
        return true;
      } catch (e) {
        console.error('signIn callback error', e);
        return false;
      }
    },
    async jwt({ token, user, account }) {
      if (user?.email) {
        token.email = user.email;
      }
      if (token?.email && !token.uid) {
        try {
          const { users } = await getCollections();
          const dbUser = await users.findOne({ email: token.email.toLowerCase() });
          if (dbUser) {
            token.uid = String(dbUser._id);
            token.name = token.name || dbUser.name;
            token.picture = token.picture || dbUser.image;
          }
        } catch (e) {
          console.error('jwt callback error', e);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid || null;
        session.user.email = token.email || session.user.email;
      }
      return session;
    },
  },
};
