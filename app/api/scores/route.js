import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { ObjectId } from 'mongodb';
import { authOptions } from '@/lib/auth';
import { ensureIndexes, getCollections } from '@/lib/mongodb';
import { VALID_GAME_KEYS, maxScoreFor } from '@/lib/games';

const VALID_GAMES = VALID_GAME_KEYS;

function userIdToObjectId(uid) {
  try {
    return new ObjectId(uid);
  } catch {
    return null;
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const game = searchParams.get('game');
    const scope = searchParams.get('scope') || 'top';

    if (!VALID_GAMES.has(game)) {
      return NextResponse.json({ error: 'Invalid game' }, { status: 400 });
    }

    await ensureIndexes();
    const { scores } = await getCollections();

    if (scope === 'me') {
      const session = await getServerSession(authOptions);
      if (!session?.user?.id) {
        return NextResponse.json({ items: [] });
      }
      const uid = userIdToObjectId(session.user.id);
      if (!uid) return NextResponse.json({ items: [] });
      const items = await scores
        .find({ userId: uid, game })
        .sort({ createdAt: -1 })
        .limit(20)
        .toArray();
      return NextResponse.json({
        items: items.map((s) => ({
          id: String(s._id),
          score: s.score,
          createdAt: s.createdAt,
        })),
      });
    }

    // top
    const items = await scores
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
        { $limit: 10 },
      ])
      .toArray();

    return NextResponse.json({
      items: items.map((s) => ({
        userName: s.userName || (s.userEmail ? s.userEmail.split('@')[0] : 'anon'),
        score: s.score,
        createdAt: s.createdAt,
      })),
    });
  } catch (e) {
    console.error('GET /api/scores error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const game = String(body.game || '');
    const score = Number(body.score);

    if (!VALID_GAMES.has(game)) {
      return NextResponse.json({ error: 'Invalid game' }, { status: 400 });
    }
    if (!Number.isFinite(score) || score < 0 || score > maxScoreFor(game)) {
      return NextResponse.json({ error: 'Invalid score' }, { status: 400 });
    }

    const uid = userIdToObjectId(session.user.id);
    if (!uid) {
      return NextResponse.json({ error: 'Invalid user' }, { status: 400 });
    }

    await ensureIndexes();
    const { scores } = await getCollections();
    await scores.insertOne({
      userId: uid,
      userEmail: session.user.email,
      userName: session.user.name || null,
      game,
      score: Math.floor(score),
      createdAt: new Date(),
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    console.error('POST /api/scores error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
