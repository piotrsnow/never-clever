'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { getLocalScores } from '@/lib/localScores';
import { GAMES_BY_KEY } from '@/lib/games';
import ScoreDistribution from '@/components/ScoreDistribution';
import Leaderboard from '@/components/Leaderboard';

export default function ScoreBoard({ game, refreshKey = 0 }) {
  const { data: session, status } = useSession();
  const isAuthed = !!session?.user;
  const [me, setMe] = useState([]);
  const [loadingMe, setLoadingMe] = useState(true);

  const meta = GAMES_BY_KEY[game] || {};

  useEffect(() => {
    let cancelled = false;
    setLoadingMe(true);
    if (isAuthed) {
      fetch(`/api/scores?game=${game}&scope=me`)
        .then((r) => r.json())
        .then((m) => {
          if (cancelled) return;
          setMe(m.items || []);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingMe(false);
        });
    } else {
      const local = getLocalScores(game).slice(0, 12).map((s, i) => ({
        id: `local-${i}-${s.createdAt}`,
        score: s.score,
        createdAt: s.createdAt,
      }));
      setMe(local);
      setLoadingMe(false);
    }
    return () => {
      cancelled = true;
    };
  }, [game, refreshKey, isAuthed, status]);

  return (
    <div className="space-y-6">
      <ScoreDistribution
        game={game}
        title="Where you stand"
        unit={meta.unit}
        color={meta.color || '#7cc1f3'}
        refreshKey={refreshKey}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Leaderboard
          game={game}
          refreshKey={refreshKey}
          title={`${meta.title || 'Game'} \u2014 Top 10`}
          highlightUserId={session?.user?.id}
        />

        <div className="card p-4">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
            My recent {!isAuthed && <span className="text-[10px] font-normal text-slate-500">(this device)</span>}
          </h3>
          {loadingMe ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading...</p>
          ) : me.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Play a round to see your scores here.</p>
          ) : (
            <ol className="max-h-72 space-y-1 overflow-y-auto pr-1 text-sm">
              {me.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between border-b border-surface-border/60 py-1 last:border-0"
                >
                  <span className="text-slate-400">
                    {new Date(s.createdAt).toLocaleString()}
                  </span>
                  <span className="font-mono font-bold text-brand-light">{s.score}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
