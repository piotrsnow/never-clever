import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { ObjectId } from 'mongodb';
import { authOptions } from '@/lib/auth';
import { ensureIndexes, getCollections } from '@/lib/mongodb';
import { GAMES, VALID_GAME_KEYS, normalizeScore, MAX_TOTAL } from '@/lib/games';
import { mean, stddev, percentileOf, histogram, suggestBinCount } from '@/lib/stats';

export const dynamic = 'force-dynamic';

function uidFromSession(session) {
  if (!session?.user?.id) return null;
  try {
    return new ObjectId(session.user.id);
  } catch {
    return null;
  }
}

async function bestPerUserForGame(scores, game) {
  const rows = await scores
    .aggregate([
      { $match: { game } },
      { $group: { _id: '$userId', best: { $max: '$score' } } },
    ])
    .toArray();
  return rows.map((r) => ({ userId: String(r._id), best: r.best }));
}

function buildSummary(values, range) {
  const sorted = [...values].sort((a, b) => a - b);
  const mu = mean(values);
  const sd = stddev(values, mu);
  const bins = histogram(values, suggestBinCount(values.length), range).bins;
  return {
    count: values.length,
    mean: mu,
    stddev: sd,
    min: sorted[0] ?? 0,
    max: sorted[sorted.length - 1] ?? 0,
    bins,
    sorted, // server-side use only; we strip before sending
  };
}

function publicSummary(s, userValue) {
  const { sorted, ...rest } = s;
  return {
    ...rest,
    userValue: userValue ?? null,
    userPercentile: userValue == null ? null : percentileOf(sorted, userValue),
  };
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const game = searchParams.get('game') || 'all';

    await ensureIndexes();
    const { scores } = await getCollections();
    const session = await getServerSession(authOptions);
    const uid = uidFromSession(session);

    if (game === 'all') {
      // Build "skill score" per user = sum of normalized bests across every game.
      const totals = new Map();
      for (const g of GAMES) {
        const bests = await bestPerUserForGame(scores, g.key);
        for (const { userId, best } of bests) {
          const norm = normalizeScore(g.key, best);
          totals.set(userId, (totals.get(userId) || 0) + norm);
        }
      }
      const values = Array.from(totals.values());
      const summary = buildSummary(values, [0, MAX_TOTAL]);
      const userValue = uid ? totals.get(String(uid)) ?? null : null;
      return NextResponse.json({
        game: 'all',
        maxScore: MAX_TOTAL,
        ...publicSummary(summary, userValue),
      });
    }

    if (!VALID_GAME_KEYS.has(game)) {
      return NextResponse.json({ error: 'Invalid game' }, { status: 400 });
    }

    const bests = await bestPerUserForGame(scores, game);
    const values = bests.map((b) => b.best);
    const maxRaw = values.length ? Math.max(...values) : 0;
    // Pad the upper bound a bit so the user's marker isn't right against the wall.
    const upper = Math.max(maxRaw, 1) * 1.05;
    const summary = buildSummary(values, [0, upper]);

    let userValue = null;
    if (uid) {
      const me = bests.find((b) => b.userId === String(uid));
      userValue = me ? me.best : null;
    }

    return NextResponse.json({
      game,
      maxScore: upper,
      ...publicSummary(summary, userValue),
    });
  } catch (e) {
    console.error('GET /api/distribution error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
