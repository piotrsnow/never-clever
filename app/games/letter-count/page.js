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
  SHOW: 'show',
  INPUT: 'input',
  RESULT: 'result',
  OVER: 'over',
};

const MAX_LIVES = 3;
const ALPHABET = 'abcdefgh';
const DIGITS = '0123456789';

function lengthFor(level) {
  return Math.min(40, 5 + level);
}

function showMsFor(level) {
  return Math.max(1050, 3600 - level * 180);
}

function generateRound(level) {
  const len = lengthFor(level);
  // From level 4+ start sprinkling in distractor digits.
  const digitChance = level >= 4 ? Math.min(0.25, 0.05 + (level - 4) * 0.03) : 0;
  let s = '';
  for (let i = 0; i < len; i++) {
    if (Math.random() < digitChance) {
      s += DIGITS[Math.floor(Math.random() * DIGITS.length)];
    } else {
      s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    }
  }
  // Pick a target letter that actually appears (or any letter if none of them did).
  const presentLetters = Array.from(new Set(s.split('').filter((c) => /[a-z]/.test(c))));
  const pool = presentLetters.length ? presentLetters : ALPHABET.split('');
  const target = pool[Math.floor(Math.random() * pool.length)];
  const count = (s.match(new RegExp(target, 'g')) || []).length;
  return { sequence: s, target, count };
}

export default function LetterCountPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(MAX_LIVES);
  const [round, setRound] = useState(null);
  const [input, setInput] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [flash, setFlash] = useState(null);
  const [lastCorrect, setLastCorrect] = useState(null);
  const savedRef = useRef(false);
  const showTimerRef = useRef(null);
  const tickRef = useRef(null);
  const flashTimerRef = useRef(null);
  const inputRef = useRef(null);

  function clearTimers() {
    clearTimeout(showTimerRef.current);
    clearInterval(tickRef.current);
    clearTimeout(flashTimerRef.current);
    showTimerRef.current = null;
    tickRef.current = null;
  }

  useEffect(() => () => clearTimers(), []);

  function triggerFlash(kind) {
    setFlash(kind);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 600);
  }

  function startGame() {
    clearTimers();
    savedRef.current = false;
    setSavedLocal(false);
    setSavedServer(false);
    setLevel(1);
    setLives(MAX_LIVES);
    setLastCorrect(null);
    playSound('start');
    startLevel(1);
  }

  function startLevel(lv) {
    clearTimers();
    const r = generateRound(lv);
    setRound(r);
    setInput('');
    setPhase(PHASE.SHOW);
    playSound('flash');
    const duration = showMsFor(lv);
    setRemaining(Math.ceil(duration / 1000));
    let elapsed = 0;
    tickRef.current = setInterval(() => {
      elapsed += 1000;
      const left = Math.max(0, Math.ceil((duration - elapsed) / 1000));
      setRemaining(left);
      if (left === 1) playSound('lastTick');
      else if (left > 0) playSound('tick');
      if (elapsed >= duration) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
    }, 1000);
    showTimerRef.current = setTimeout(() => {
      setPhase(PHASE.INPUT);
      setTimeout(() => inputRef.current?.focus(), 50);
    }, duration);
  }

  async function submitAnswer(e) {
    e?.preventDefault();
    if (phase !== PHASE.INPUT || !round) return;
    const guess = parseInt(input, 10);
    const correct = Number.isFinite(guess) && guess === round.count;
    setLastCorrect(correct);
    if (correct) {
      triggerFlash('correct');
      playSound('levelUp');
      setPhase(PHASE.RESULT);
      showTimerRef.current = setTimeout(() => {
        const next = level + 1;
        setLevel(next);
        startLevel(next);
      }, 900);
    } else {
      const newLives = lives - 1;
      setLives(newLives);
      triggerFlash('wrong');
      playSound('wrong');
      if (newLives <= 0) {
        const finalScore = Math.max(0, level - 1);
        setPhase(PHASE.OVER);
        setTimeout(() => playSound('gameOver'), 250);
        if (!savedRef.current && finalScore > 0) {
          savedRef.current = true;
          const result = await saveScore('letters', finalScore);
          setSavedLocal(result.local);
          setSavedServer(result.server);
          setRefreshKey((k) => k + 1);
        }
      } else {
        setPhase(PHASE.RESULT);
        showTimerRef.current = setTimeout(() => startLevel(level), 1200);
      }
    }
  }

  const cardFx =
    flash === 'correct'
      ? 'fx-flash-correct'
      : flash === 'wrong'
        ? 'fx-flash-wrong fx-shake'
        : '';

  return (
    <GameLayout
      title="Letter Count"
      subtitle="A jumble of letters flashes briefly. Count how many times the asked letter appeared."
    >
      <div className={`card mb-6 flex min-h-[280px] flex-col items-center justify-center p-8 ${cardFx}`}>
        {phase === PHASE.IDLE && (
          <>
            <p className="mb-6 max-w-md text-center text-slate-300">
              A string like <span className="font-mono text-white">aagharsfsa</span> will flash
              for a moment. Then we ask: how many of letter X were there?
              You have {MAX_LIVES} lives.
            </p>
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Start
            </button>
          </>
        )}

        {phase !== PHASE.IDLE && phase !== PHASE.OVER && (
          <div className="mb-4 flex w-full justify-between text-sm font-semibold text-slate-400">
            <span>Level <span className="text-brand-light">{level}</span></span>
            <span>
              Lives:{' '}
              <span className="ml-1 text-red-400">
                {Array.from({ length: lives }).map((_, i) => '\u2764').join(' ')}
              </span>
            </span>
          </div>
        )}

        {phase === PHASE.SHOW && round && (
          <>
            <p
              key={round.sequence}
              className="my-4 break-all text-center text-3xl font-bold tracking-widest text-white fx-pop sm:text-4xl"
            >
              {round.sequence}
            </p>
            <div className="mt-2 h-1 w-48 overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full bg-brand transition-all duration-1000 ease-linear"
                style={{
                  width: `${(remaining / Math.ceil(showMsFor(level) / 1000)) * 100}%`,
                }}
              />
            </div>
          </>
        )}

        {phase === PHASE.INPUT && round && (
          <form onSubmit={submitAnswer} className="flex w-full max-w-xs flex-col items-center">
            <p className="mb-4 text-slate-300">
              How many <span className="rounded bg-brand/20 px-2 py-0.5 font-mono text-2xl text-brand-light">
                {round.target}
              </span> were there?
            </p>
            <input
              ref={inputRef}
              inputMode="numeric"
              pattern="[0-9]*"
              value={input}
              onChange={(e) => setInput(e.target.value.replace(/[^0-9]/g, ''))}
              className="input mb-4 text-center text-2xl tracking-widest"
              autoFocus
            />
            <button type="submit" className="btn-primary px-6 py-2">
              Submit
            </button>
          </form>
        )}

        {phase === PHASE.RESULT && round && (
          <>
            {lastCorrect ? (
              <p className="text-2xl font-bold text-emerald-400 fx-pop">Correct!</p>
            ) : (
              <p className="text-2xl font-bold text-red-400 fx-pop">Wrong</p>
            )}
            <p className="mt-2 text-slate-300">
              Letter <span className="font-mono text-white">{round.target}</span> appeared{' '}
              <span className="font-bold text-white">{round.count}</span> times
            </p>
            <p className="mt-1 break-all font-mono text-sm text-slate-500">{round.sequence}</p>
          </>
        )}

        {phase === PHASE.OVER && (
          <>
            <h2 className="mb-2 text-2xl font-bold text-white">Game over</h2>
            <p className="my-4 text-5xl font-bold text-brand-light">Level {Math.max(0, level - 1)}</p>
            <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Play again
            </button>
          </>
        )}
      </div>

      <ScoreBoard game="letters" refreshKey={refreshKey} />
    </GameLayout>
  );
}
