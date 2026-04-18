import { NextResponse } from 'next/server';
import { ensureIndexes, getCollections } from '@/lib/mongodb';
import { GAMES, VALID_GAME_KEYS, normalizeScore } from '@/lib/games';

export const dynamic = 'force-dynamic';

const LIMIT = 10;

async function topPerGame(scores, game) {
  const rows = await scores
    .aggregate([
      { $match: { game } },
      { $sort: { score: -1, createdAt: 1 } },
      {
        $group: {
          _id: '$userId',
          score: { $first: '$score' },
          userEmail: { $first: '$userEmail' },
          userName: { $first: '$userName' },
          createdAt: { $first: '$createdAt' },
        },
      },
      { $sort: { score: -1 } },
      { $limit: LIMIT },
    ])
    .toArray();
  return rows.map((s) => ({
    userId: String(s._id),
    name: s.userName || (s.userEmail ? s.userEmail.split('@')[0] : 'anon'),
    score: s.score,
    createdAt: s.createdAt,
  }));
}

async function globalLeaderboard(scores) {
  // Best per (user, game), then sum normalized values.
  const rows = await scores
    .aggregate([
      { $sort: { score: -1 } },
      {
        $group: {
          _id: { userId: '$userId', game: '$game' },
          best: { $max: '$score' },
          userEmail: { $first: '$userEmail' },
          userName: { $first: '$userName' },
        },
      },
    ])
    .toArray();

  const byUser = new Map();
  for (const r of rows) {
    const uid = String(r._id.userId);
    const game = r._id.game;
    if (!VALID_GAME_KEYS.has(game)) continue;
    let entry = byUser.get(uid);
    if (!entry) {
      entry = {
        userId: uid,
        name: r.userName || (r.userEmail ? r.userEmail.split('@')[0] : 'anon'),
        total: 0,
        bests: {},
        gamesPlayed: 0,
      };
      byUser.set(uid, entry);
    }
    entry.bests[game] = r.best;
    entry.total += normalizeScore(game, r.best);
    entry.gamesPlayed += 1;
  }

  const list = Array.from(byUser.values()).sort((a, b) => b.total - a.total);
  return list.slice(0, LIMIT).map((u) => ({
    ...u,
    total: Math.round(u.total * 10) / 10,
  }));
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const game = searchParams.get('game') || 'all';

    await ensureIndexes();
    const { scores } = await getCollections();

    if (game === 'all') {
      const items = await globalLeaderboard(scores);
      return NextResponse.json({ scope: 'global', items });
    }

    if (!VALID_GAME_KEYS.has(game)) {
      return NextResponse.json({ error: 'Invalid game' }, { status: 400 });
    }

    const items = await topPerGame(scores, game);
    return NextResponse.json({ scope: 'game', game, items });
  } catch (e) {
    console.error('GET /api/leaderboard error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
