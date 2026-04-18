// Single source of truth for all games in the app.
// Adding a new game here makes it appear on the home page,
// be valid in the API, and accept local scores automatically.
//
// Score normalization
// -------------------
// `targetScore` represents a strong-but-realistic score for that game.
// When we compute a player's "total skill" across all games we normalize
// each personal best to `min(100, best / targetScore * 100)`. This makes
// games comparable even though their raw scales (and units) differ wildly.

export const GAMES = [
  {
    key: 'verbal',
    href: '/games/verbal-memory',
    title: 'Verbal Memory',
    icon: 'A',
    color: '#a78bfa',
    description:
      'Words flash one by one. Mark each as SEEN or NEW. You have 3 lives - how many can you remember?',
    maxScore: 100000,
    targetScore: 80,
    unit: 'words',
  },
  {
    key: 'number',
    href: '/games/number-memory',
    title: 'Number Memory',
    icon: '7',
    color: '#22d3ee',
    description:
      'A number appears for a few seconds, then disappears. Type it back. Each level adds one more digit.',
    maxScore: 1000,
    targetScore: 14,
    unit: 'digits',
  },
  {
    key: 'chimp',
    href: '/games/chimp-test',
    title: 'Chimp Test',
    icon: '#',
    color: '#f59e0b',
    description:
      'Numbers appear on a grid, then vanish after your first click. Tap them in order, low to high.',
    maxScore: 1000,
    targetScore: 18,
    unit: 'level',
  },
  {
    key: 'color',
    href: '/games/color-match',
    title: 'Color Match',
    icon: '\u25CF',
    color: '#ec4899',
    description:
      'A target color flashes. Slide R, G, B to match it. The closer you get, the more points you score across 5 rounds.',
    maxScore: 1000,
    targetScore: 850,
    unit: 'pts',
  },
  {
    key: 'letters',
    href: '/games/letter-count',
    title: 'Letter Count',
    icon: 'a',
    color: '#34d399',
    description:
      'A jumble of letters flashes briefly, like aaghhdsfsa. Count how many times the asked letter appeared.',
    maxScore: 1000,
    targetScore: 800,
    unit: 'pts',
  },
  {
    key: 'reaction',
    href: '/games/reaction-time',
    title: 'Reaction Time',
    icon: '\u26A1',
    color: '#fbbf24',
    description:
      'When the screen turns green, click as fast as you can. Best of 5 trials - lower ms is better.',
    maxScore: 600,
    targetScore: 380,
    unit: 'pts',
  },
  {
    key: 'sequence',
    href: '/games/sequence-memory',
    title: 'Sequence Memory',
    icon: '\u25A6',
    color: '#60a5fa',
    description:
      'Watch the colored panels flash a pattern, then repeat it. Each level adds one more step.',
    maxScore: 100,
    targetScore: 14,
    unit: 'level',
  },
  {
    key: 'aim',
    href: '/games/aim-trainer',
    title: 'Aim Trainer',
    icon: '\u25CE',
    color: '#f472b6',
    description:
      'Thirty targets, one at a time. Click them as fast as you can. Faster average click time wins.',
    maxScore: 999,
    targetScore: 720,
    unit: 'pts',
  },
  {
    key: 'math',
    href: '/games/math-sprint',
    title: 'Math Sprint',
    icon: '+',
    color: '#a3e635',
    description:
      'Solve as many simple equations as you can in 30 seconds. One mistake and the round ends.',
    maxScore: 200,
    targetScore: 28,
    unit: 'solved',
  },
];

export const GAMES_BY_KEY = Object.fromEntries(GAMES.map((g) => [g.key, g]));

export const VALID_GAME_KEYS = new Set(GAMES.map((g) => g.key));

export function maxScoreFor(key) {
  return GAMES_BY_KEY[key]?.maxScore ?? 1000;
}

export function targetScoreFor(key) {
  return GAMES_BY_KEY[key]?.targetScore ?? 100;
}

// Normalize a raw score for one game into a 0..100 "skill points" value.
// Capped at 100 so over-performance in one game can't dwarf the others.
export function normalizeScore(key, rawScore) {
  const target = targetScoreFor(key);
  if (!Number.isFinite(rawScore) || rawScore <= 0 || target <= 0) return 0;
  return Math.min(100, (rawScore / target) * 100);
}

// Maximum total across every game (one perfect normalized 100 per game).
export const MAX_TOTAL = GAMES.length * 100;
