'use client';

import { useEffect, useState } from 'react';

function medal(rank) {
  if (rank === 1) return 'bg-amber-300/20 text-amber-200 border-amber-400/40';
  if (rank === 2) return 'bg-slate-300/20 text-slate-100 border-slate-300/40';
  if (rank === 3) return 'bg-orange-400/20 text-orange-200 border-orange-400/40';
  return 'bg-slate-700/40 text-slate-300 border-surface-border';
}

export default function Leaderboard({
  game = 'all',
  refreshKey = 0,
  title,
  scoreLabel,
  formatScore,
  showBadge = false,
  highlightUserId,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/leaderboard?game=${encodeURIComponent(game)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setItems(d.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [game, refreshKey]);

  const isGlobal = game === 'all';

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          {title || (isGlobal ? 'Global Top 10' : 'Top 10')}
        </h3>
        {showBadge && isGlobal && (
          <span className="rounded-full border border-brand/40 bg-brand/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-light">
            skill score
          </span>
        )}
      </div>

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">Loading...</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">No scores yet.</p>
      ) : (
        <ol className="space-y-1.5">
          {items.map((s, i) => {
            const rank = i + 1;
            const value = isGlobal ? s.total : s.score;
            const isMe = highlightUserId && s.userId === highlightUserId;
            return (
              <li
                key={s.userId || i}
                className={
                  'flex items-center gap-3 rounded-lg border px-2.5 py-1.5 text-sm transition ' +
                  (isMe
                    ? 'border-brand/60 bg-brand/10'
                    : 'border-transparent hover:border-surface-border hover:bg-surface-elev/40')
                }
              >
                <span
                  className={
                    'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ' +
                    medal(rank)
                  }
                >
                  {rank}
                </span>
                <span className="flex-1 truncate text-slate-200">
                  {s.name}
                  {isMe && <span className="ml-1 text-xs text-brand-light">(you)</span>}
                </span>
                <span className="font-mono font-bold text-brand-light">
                  {formatScore ? formatScore(value) : value}
                  {scoreLabel && (
                    <span className="ml-1 text-[10px] font-normal uppercase tracking-wider text-slate-500">
                      {scoreLabel}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
