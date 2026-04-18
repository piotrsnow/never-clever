'use client';

import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import SoundToggle from '@/components/SoundToggle';

export default function Navbar() {
  const { data: session, status } = useSession();

  return (
    <header className="border-b border-surface-border bg-surface-card/70 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold text-white">
          <span className="rounded bg-brand/20 px-2 py-1 text-sm uppercase tracking-wider text-brand-light">
            never
          </span>
          <span>clever</span>
        </Link>

        <nav className="flex items-center gap-4 text-sm">
          <Link href="/" className="text-slate-300 hover:text-white">
            Games
          </Link>
          <Link href="/scores" className="text-slate-300 hover:text-white">
            My scores
          </Link>
          <SoundToggle />
          {status === 'loading' ? null : session ? (
            <div className="flex items-center gap-3">
              <span className="hidden text-slate-300 sm:inline">
                {session.user?.name || session.user?.email}
              </span>
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="btn-outline text-sm"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="btn-outline text-sm">
                Sign in
              </Link>
              <Link href="/register" className="btn-primary text-sm">
                Register
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
