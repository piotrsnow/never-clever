import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { ensureIndexes, getCollections } from '@/lib/mongodb';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const body = await req.json();
    const email = String(body.email || '').toLowerCase().trim();
    const password = String(body.password || '');
    const name = body.name ? String(body.name).trim().slice(0, 60) : null;

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Invalid email' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 },
      );
    }

    await ensureIndexes();
    const { users } = await getCollections();

    const existing = await users.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await users.insertOne({
      email,
      name,
      provider: 'credentials',
      passwordHash,
      createdAt: new Date(),
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    console.error('register error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
