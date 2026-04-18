import './globals.css';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import Providers from '@/components/Providers';
import Navbar from '@/components/Navbar';

export const metadata = {
  title: 'never clever - brain games',
  description: 'Test your memory with verbal, number and chimp tests.',
};

export default async function RootLayout({ children }) {
  const session = await getServerSession(authOptions);

  return (
    <html lang="en">
      <body>
        <Providers session={session}>
          <Navbar />
          <main className="min-h-[calc(100vh-64px)]">{children}</main>
          <footer className="border-t border-surface-border py-6 text-center text-sm text-slate-500">
            never clever &middot; built with Next.js
          </footer>
        </Providers>
      </body>
    </html>
  );
}
