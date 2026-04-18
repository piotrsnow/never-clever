import { addLocalScore } from './localScores';

export async function saveScore(game, score) {
  const local = !!addLocalScore(game, score);

  let server = false;
  try {
    const res = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ game, score }),
    });
    server = res.ok;
  } catch {
    server = false;
  }

  return { local, server };
}
