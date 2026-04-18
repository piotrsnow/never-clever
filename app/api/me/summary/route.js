import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { ObjectId } from 'mongodb';
import { authOptions } from '@/lib/auth';
import { ensureIndexes, getCollections } from '@/lib/mongodb';
import { GAMES, normalizeScore, MAX_TOTAL } from '@/lib/games';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ authed: false, items: [], total: 0, max: MAX_TOTAL });
    }
    let uid;
    try {
      uid = new ObjectId(session.user.id);
    } catch {
      return NextResponse.json({ authed: false, items: [], total: 0, max: MAX_TOTAL });
    }

    await ensureIndexes();
    const { scores } = await getCollections();

    // Per-game best for this user.
    const myBests = await scores
      .aggregate([
        { $match: { userId: uid } },
        {
          $group: {
            _id: '$game',
            best: { $max: '$score' },
            plays: { $sum: 1 },
            lastAt: { $max: '$createdAt' },
          },
        },
      ])
      .toArray();

    const myMap = new Map(myBests.map((r) => [r._id, r]));

    // For each game, find user's rank against other users' bests (best per user).
    const items = [];
    let total = 0;
    let totalRanked = 0;
    let totalPlayers = 0;

    for (const g of GAMES) {
      const mine = myMap.get(g.key);
      const best = mine?.best ?? null;
      const norm = best == null ? 0 : normalizeScore(g.key, best);
      total += norm;

      // Rank: count of distinct users with strictly higher best.
      let rank = null;
      let totalUsers = 0;
      if (best != null) {
        const counts = await scores
          .aggregate([
            { $match: { game: g.key } },
            { $group: { _id: '$userId', best: { $max: '$score' } } },
            {
              $facet: {
                higher: [{ $match: { best: { $gt: best } } }, { $count: 'n' }],
                all: [{ $count: 'n' }],
              },
            },
          ])
          .toArray();
        const higher = counts[0]?.higher?.[0]?.n ?? 0;
        totalUsers = counts[0]?.all?.[0]?.n ?? 0;
        rank = higher + 1;
      } else {
        totalUsers = await scores.distinct('userId', { game: g.key }).then((a) => a.length);
      }

      items.push({
        key: g.key,
        title: g.title,
        href: g.href,
        icon: g.icon,
        color: g.color,
        unit: g.unit,
        targetScore: g.targetScore,
        best,
        normalized: Math.round(norm * 10) / 10,
        plays: mine?.plays ?? 0,
        lastAt: mine?.lastAt ?? null,
        rank,
        totalUsers,
      });
    }

    // Global rank: how many other users have higher total skill score.
    const allUserBests = await scores
      .aggregate([
        { $group: { _id: { userId: '$userId', game: '$game' }, best: { $max: '$score' } } },
      ])
      .toArray();
    const totalsByUser = new Map();
    for (const r of allUserBests) {
      const u = String(r._id.userId);
      const sum = (totalsByUser.get(u) || 0) + normalizeScore(r._id.game, r.best);
      totalsByUser.set(u, sum);
    }
    totalPlayers = totalsByUser.size;
    let higherTotal = 0;
    for (const [, t] of totalsByUser) if (t > total + 1e-9) higherTotal += 1;
    totalRanked = higherTotal + 1;

    return NextResponse.json({
      authed: true,
      user: {
        name: session.user.name || session.user.email,
        email: session.user.email,
      },
      items,
      total: Math.round(total * 10) / 10,
      max: MAX_TOTAL,
      rank: totalPlayers > 0 ? totalRanked : null,
      totalPlayers,
    });
  } catch (e) {
    console.error('GET /api/me/summary error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
