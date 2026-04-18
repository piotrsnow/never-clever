'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import SaveStatus from '@/components/games/SaveStatus';
import { saveScore } from '@/lib/saveScore';
import { playSound } from '@/lib/sounds';

const PHASE = {
  IDLE: 'idle',
  MEMORIZE: 'memorize',
  GUESS: 'guess',
  RESULT: 'result',
  OVER: 'over',
};
const TOTAL_ROUNDS = 5;
const MEMORIZE_SECONDS = 5;
// Maximum rating per round (1-10 scale, fractions allowed).
const MAX_RATING = 10;
const MIN_RATING = 1;
// Distance at (or beyond) which the player gets the minimum rating.
const MAX_DISTANCE = 150;
// Score saved to the leaderboard per rating point. 5 rounds * 10 * 20 = 1000.
const SCORE_PER_RATING = 20;

function randByte() {
  return 30 + Math.floor(Math.random() * 196);
}

function randomColor() {
  return { r: randByte(), g: randByte(), b: randByte() };
}

function rgbString({ r, g, b }) {
  return `rgb(${r}, ${g}, ${b})`;
}

function distance(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt((dr * dr + dg * dg + db * db) / 3);
}

// Maps RGB distance to a rating in [MIN_RATING, MAX_RATING], linearly.
// Distance 0 -> 10.00, distance >= MAX_DISTANCE -> 1.00.
function ratingFor(d) {
  const ratio = Math.max(0, Math.min(1, 1 - d / MAX_DISTANCE));
  return MIN_RATING + (MAX_RATING - MIN_RATING) * ratio;
}

export default function ColorMatchPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [round, setRound] = useState(0);
  const [target, setTarget] = useState({ r: 128, g: 128, b: 128 });
  const [guess, setGuess] = useState({ r: 128, g: 128, b: 128 });
  const [roundResult, setRoundResult] = useState(null);
  const [totalRating, setTotalRating] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [flash, setFlash] = useState(null);
  const [countdown, setCountdown] = useState(MEMORIZE_SECONDS);
  const savedRef = useRef(false);
  const flashTimerRef = useRef(null);
  const tickTimerRef = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(flashTimerRef.current);
      clearInterval(tickTimerRef.current);
    },
    []
  );

  function triggerFlash(kind) {
    setFlash(kind);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 600);
  }

  // Begins the MEMORIZE phase for the given target. Plays a tick each second
  // and switches to GUESS once the countdown reaches 0.
  function startMemorize(targetColor) {
    setTarget(targetColor);
    setGuess({ r: 128, g: 128, b: 128 });
    setRoundResult(null);
    setCountdown(MEMORIZE_SECONDS);
    setPhase(PHASE.MEMORIZE);
    playSound('tick');

    clearInterval(tickTimerRef.current);
    tickTimerRef.current = setInterval(() => {
      setCountdown((c) => {
        const next = c - 1;
        if (next <= 0) {
          clearInterval(tickTimerRef.current);
          playSound('lastTick');
          setPhase(PHASE.GUESS);
          return 0;
        }
        playSound(next === 1 ? 'lastTick' : 'tick');
        return next;
      });
    }, 1000);
  }

  function startGame() {
    savedRef.current = false;
    setSavedLocal(false);
    setSavedServer(false);
    setTotalRating(0);
    setRound(1);
    playSound('start');
    startMemorize(randomColor());
  }

  function submitGuess() {
    if (phase !== PHASE.GUESS) return;
    const d = distance(target, guess);
    const rating = ratingFor(d);
    const newTotal = totalRating + rating;
    setTotalRating(newTotal);
    setRoundResult({ distance: d, rating });
    setPhase(PHASE.RESULT);
    if (rating >= 8.5) {
      triggerFlash('correct');
      playSound('correct');
    } else if (rating <= 3) {
      triggerFlash('wrong');
      playSound('wrong');
    } else {
      playSound('flash');
    }
  }

  async function nextRound() {
    if (round >= TOTAL_ROUNDS) {
      setPhase(PHASE.OVER);
      setTimeout(() => playSound('gameOver'), 200);
      const finalScore = Math.round(totalRating * SCORE_PER_RATING);
      if (!savedRef.current && finalScore > 0) {
        savedRef.current = true;
        const result = await saveScore('color', finalScore);
        setSavedLocal(result.local);
        setSavedServer(result.server);
        setRefreshKey((k) => k + 1);
      }
      return;
    }
    setRound((r) => r + 1);
    startMemorize(randomColor());
  }

  const cardFx =
    flash === 'correct'
      ? 'fx-flash-correct'
      : flash === 'wrong'
        ? 'fx-flash-wrong fx-shake'
        : '';

  const finalScore = Math.round(totalRating * SCORE_PER_RATING);
  const maxTotalRating = TOTAL_ROUNDS * MAX_RATING;
  const showTarget = phase === PHASE.MEMORIZE || phase === PHASE.RESULT;

  return (
    <GameLayout
      title="Color Match"
      subtitle="Memorise the target color in 5 seconds, then recreate it from memory with the R, G, B sliders."
    >
      <div className={`card mb-6 p-6 ${cardFx}`}>
        {phase === PHASE.IDLE && (
          <div className="flex flex-col items-center py-6">
            <p className="mb-6 max-w-md text-center text-slate-300">
              Five rounds. Each round the target color is shown for {MEMORIZE_SECONDS}{' '}
              seconds, then disappears - recreate it from memory. You get a 1.00 - 10.00
              accuracy rating per round.
            </p>
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Start
            </button>
          </div>
        )}

        {(phase === PHASE.MEMORIZE ||
          phase === PHASE.GUESS ||
          phase === PHASE.RESULT) && (
          <>
            <div className="mb-4 flex justify-between text-sm font-semibold text-slate-400">
              <span>
                Round <span className="text-brand-light">{round}</span> / {TOTAL_ROUNDS}
              </span>
              <span>
                Total:{' '}
                <span className="text-brand-light">{totalRating.toFixed(2)}</span>
                <span className="text-slate-500"> / {maxTotalRating.toFixed(2)}</span>
              </span>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-3">
              <div className="flex flex-col items-center">
                <p className="mb-2 text-xs uppercase tracking-wider text-slate-400">
                  Target
                </p>
                <div
                  className="relative h-32 w-full overflow-hidden rounded-lg border border-slate-700"
                  style={{
                    background: showTarget ? rgbString(target) : '#1e293b',
                  }}
                >
                  {phase === PHASE.MEMORIZE && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span
                        key={countdown}
                        className="fx-pop rounded-full bg-black/50 px-4 py-1 text-3xl font-bold text-white shadow-lg"
                      >
                        {countdown}
                      </span>
                    </div>
                  )}
                  {phase === PHASE.GUESS && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-xs uppercase tracking-wider text-slate-400">
                        hidden
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-center">
                <p className="mb-2 text-xs uppercase tracking-wider text-slate-400">
                  Your color
                </p>
                <div
                  className="h-32 w-full rounded-lg border border-slate-700"
                  style={{ background: rgbString(guess) }}
                />
              </div>
            </div>

            <div className="space-y-3">
              <Slider
                label="R"
                color="bg-red-500"
                value={guess.r}
                disabled={phase !== PHASE.GUESS}
                onChange={(v) => setGuess((g) => ({ ...g, r: v }))}
              />
              <Slider
                label="G"
                color="bg-emerald-500"
                value={guess.g}
                disabled={phase !== PHASE.GUESS}
                onChange={(v) => setGuess((g) => ({ ...g, g: v }))}
              />
              <Slider
                label="B"
                color="bg-sky-500"
                value={guess.b}
                disabled={phase !== PHASE.GUESS}
                onChange={(v) => setGuess((g) => ({ ...g, b: v }))}
              />
            </div>

            {phase === PHASE.MEMORIZE && (
              <p className="mt-6 text-center text-sm text-slate-400">
                Memorise the color - sliders unlock when it disappears.
              </p>
            )}

            {phase === PHASE.GUESS && (
              <div className="mt-6 flex justify-center">
                <button onClick={submitGuess} className="btn-primary px-6 py-2">
                  Lock in guess
                </button>
              </div>
            )}

            {phase === PHASE.RESULT && roundResult && (
              <div className="mt-6 flex flex-col items-center">
                <p className="text-sm text-slate-300">
                  Distance:{' '}
                  <span className="font-mono text-white">
                    {roundResult.distance.toFixed(1)}
                  </span>
                </p>
                <p className="my-2 text-4xl font-bold text-brand-light fx-pop">
                  {roundResult.rating.toFixed(2)}
                  <span className="text-xl text-slate-500"> / 10.00</span>
                </p>
                <p className="mb-4 text-xs text-slate-500">
                  Target: {rgbString(target)} - You: {rgbString(guess)}
                </p>
                <button onClick={nextRound} className="btn-primary px-6 py-2">
                  {round >= TOTAL_ROUNDS ? 'See result' : 'Next round'}
                </button>
              </div>
            )}
          </>
        )}

        {phase === PHASE.OVER && (
          <div className="flex flex-col items-center py-6">
            <h2 className="mb-2 text-2xl font-bold text-white">Game over</h2>
            <p className="my-4 text-5xl font-bold text-brand-light">
              {totalRating.toFixed(2)}
              <span className="text-2xl text-slate-500"> / {maxTotalRating.toFixed(2)}</span>
            </p>
            <p className="mb-4 text-sm text-slate-400">
              Leaderboard score: {finalScore}
            </p>
            <SaveStatus
              session={session}
              savedLocal={savedLocal}
              savedServer={savedServer}
            />
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Play again
            </button>
          </div>
        )}
      </div>

      <ScoreBoard game="color" refreshKey={refreshKey} />
    </GameLayout>
  );
}

function Slider({ label, color, value, onChange, disabled }) {
  return (
    <div className={`flex items-center gap-3 ${disabled ? 'opacity-40' : ''}`}>
      <span
        className={`flex h-7 w-7 items-center justify-center rounded text-xs font-bold text-white ${color}`}
      >
        {label}
      </span>
      <input
        type="range"
        min={0}
        max={255}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-brand disabled:cursor-not-allowed"
      />
      <span className="w-10 text-right font-mono text-sm text-slate-300">{value}</span>
    </div>
  );
}
