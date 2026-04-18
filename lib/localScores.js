import { VALID_GAME_KEYS } from './games';

const STORAGE_KEY = 'nc:scores:v2';
const MAX_PER_GAME = 100;

function isBrowser() {
  return typeof window !== 'undefined' && !!window.localStorage;
}

function emptyAll() {
  const out = {};
  for (const k of VALID_GAME_KEYS) out[k] = [];
  return out;
}

function readAll() {
  if (!isBrowser()) return emptyAll();
  try {
    const out = emptyAll();
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const k of VALID_GAME_KEYS) {
        if (Array.isArray(parsed?.[k])) out[k] = parsed[k];
      }
      return out;
    }
    // One-time migration from the old v1 format that only had verbal/number/chimp.
    const legacy = window.localStorage.getItem('nc:scores:v1');
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      for (const k of ['verbal', 'number', 'chimp']) {
        if (Array.isArray(parsedLegacy?.[k]) && VALID_GAME_KEYS.has(k)) {
          out[k] = parsedLegacy[k];
        }
      }
      writeAll(out);
    }
    return out;
  } catch {
    return emptyAll();
  }
}

function writeAll(data) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage may be full or blocked; ignore
  }
}

export function addLocalScore(game, score) {
  if (!VALID_GAME_KEYS.has(game)) return null;
  const value = Math.floor(Number(score));
  if (!Number.isFinite(value) || value < 0) return null;
  const all = readAll();
  const entry = { score: value, createdAt: new Date().toISOString() };
  const next = [entry, ...(all[game] || [])].slice(0, MAX_PER_GAME);
  all[game] = next;
  writeAll(all);
  return entry;
}

export function getLocalScores(game) {
  const all = readAll();
  if (game) return all[game] || [];
  return all;
}

export function getLocalBest(game) {
  const list = getLocalScores(game);
  if (!list.length) return null;
  return list.reduce((best, s) => (s.score > best ? s.score : best), 0);
}

export function clearLocalScores(game) {
  const all = readAll();
  if (game) {
    all[game] = [];
  } else {
    for (const k of VALID_GAME_KEYS) all[k] = [];
  }
  writeAll(all);
}
