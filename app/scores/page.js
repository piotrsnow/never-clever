'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { clearLocalScores, getLocalScores } from '@/lib/localScores';
import { GAMES } from '@/lib/games';

const GAME_LIST = GAMES.map((g) => ({ key: g.key, label: g.title, href: g.href }));

function emptyMap() {
  const out = {};
  for (const g of GAME_LIST) out[g.key] = [];
  return out;
}

export default function ScoresPage() {
  const { data: session, status } = useSession();
  const isAuthed = !!session?.user;

  const [local, setLocal] = useState(emptyMap);
  const [server, setServer] = useState(emptyMap);
  const [loadingServer, setLoadingServer] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (isAuthed) {
      setLocal(emptyMap());
      return;
    }
    setLocal(getLocalScores());
  }, [tick, isAuthed]);

  useEffect(() => {
    if (!isAuthed) {
      setServer(emptyMap());
      return;
    }
    let cancelled = false;
    setLoadingServer(true);
    Promise.all(
      GAME_LIST.map((g) =>
        fetch(`/api/scores?game=${g.key}&scope=me`)
          .then((r) => r.json())
          .then((d) => [g.key, (d.items || []).map((s) => ({ score: s.score, createdAt: s.createdAt }))])
          .catch(() => [g.key, []])
      )
    )
      .then((entries) => {
        if (cancelled) return;
        const next = emptyMap();
        for (const [key, items] of entries) next[key] = items;
        setServer(next);
      })
      .finally(() => {
        if (!cancelled) setLoadingServer(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthed, tick]);

  const merged = useMemo(() => {
    const out = {};
    for (const g of GAME_LIST) {
      const serverList = (server[g.key] || []).map((s) => ({ ...s, source: 'server' }));
      const localList = isAuthed
        ? []
        : (local[g.key] || []).map((s) => ({ ...s, source: 'local' }));
      const seen = new Set();
      const all = [...serverList, ...localList].filter((s) => {
        const key = `${s.source}:${s.createdAt}:${s.score}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const best = all.reduce((b, s) => (s.score > b ? s.score : b), 0);
      out[g.key] = { all, best: all.length ? best : null, count: all.length };
    }
    return out;
  }, [local, server, isAuthed]);

  const handleClear = useCallback((gameKey) => {
    if (typeof window === 'undefined') return;
    const label = GAME_LIST.find((g) => g.key === gameKey)?.label || gameKey;
    if (!window.confirm(`Clear all local scores for ${label}? This will not affect saved server scores.`)) return;
    clearLocalScores(gameKey);
    setTick((t) => t + 1);
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">My scores</h1>
          <p className="mt-1 text-slate-400">
            {isAuthed ? (
              <>
                Signed in as <span className="font-semibold text-slate-200">{session.user.email}</span>.
                Showing scores saved to your account.
              </>
            ) : status === 'loading' ? (
              <>Loading session...</>
            ) : (
              <>
                Playing as guest. Scores are saved on this device.{' '}
                <Link href="/login" className="text-brand-light hover:underline">
                  Sign in
                </Link>{' '}
                to keep them across devices.
              </>
            )}
          </p>
        </div>
        {isAuthed && loadingServer && (
          <span className="text-sm text-slate-500">Loading server scores...</span>
        )}
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_LIST.map((g) => {
          const data = merged[g.key];
          return (
            <div key={g.key} className="card flex flex-col p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">{g.label}</h2>
                  <p className="mt-1 text-sm text-slate-500">Best</p>
                  <p className="text-3xl font-bold text-brand-light">
                    {data.best ?? '-'}
                  </p>
                </div>
                <Link
                  href={g.href}
                  className="rounded-md border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Play
                </Link>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-300">
                  History <span className="text-slate-500">({data.count})</span>
                </p>
                {(local[g.key] || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleClear(g.key)}
                    className="text-xs text-slate-500 hover:text-red-400"
                  >
                    Clear local
                  </button>
                )}
              </div>

              {data.all.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No plays yet.</p>
              ) : (
                <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto pr-1 text-sm">
                  {data.all.slice(0, 30).map((r, i) => (
                    <li
                      key={`${r.source}-${r.createdAt}-${i}`}
                      className="flex items-center justify-between border-b border-surface-border py-1 last:border-0"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-slate-400">
                          {new Date(r.createdAt).toLocaleString()}
                        </span>
                        <SourceBadge source={r.source} />
                      </span>
                      <span className="font-bold text-brand-light">{r.score}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SourceBadge({ source }) {
  const isLocal = source === 'local';
  return (
    <span
      className={
        'rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider ' +
        (isLocal
          ? 'bg-slate-800 text-slate-400'
          : 'bg-brand/20 text-brand-light')
      }
      title={isLocal ? 'Saved on this device' : 'Saved on the server'}
    >
      {isLocal ? 'device' : 'cloud'}
    </span>
  );
}
