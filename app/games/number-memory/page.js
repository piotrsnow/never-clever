'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import { saveScore } from '@/lib/saveScore';
import { playSound } from '@/lib/sounds';

const PHASE = {
  IDLE: 'idle',
  SHOW: 'show',
  COUNTDOWN: 'countdown',
  INPUT: 'input',
  RESULT: 'result',
  OVER: 'over',
};

function generateNumber(level) {
  let s = String(Math.floor(Math.random() * 9) + 1);
  for (let i = 1; i < level; i++) {
    s += String(Math.floor(Math.random() * 10));
  }
  return s;
}

function showDuration(level) {
  return 2250 + level * 450;
}

export default function NumberMemoryPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [level, setLevel] = useState(1);
  const [number, setNumber] = useState('');
  const [input, setInput] = useState('');
  const [lastCorrect, setLastCorrect] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const savedRef = useRef(false);
  const [remaining, setRemaining] = useState(0);
  const [flash, setFlash] = useState(null);
  const timerRef = useRef(null);
  const tickRef = useRef(null);
  const flashTimerRef = useRef(null);
  const inputRef = useRef(null);

  function clearTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }

  function triggerFlash(kind) {
    setFlash(kind);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 600);
  }

  useEffect(() => () => {
    clearTimer();
    clearTimeout(flashTimerRef.current);
  }, []);

  function startGame() {
    clearTimer();
    setSavedLocal(false);
    setSavedServer(false);
    savedRef.current = false;
    setLevel(1);
    setLastCorrect(null);
    playSound('start');
    startLevel(1);
  }

  function startLevel(lv) {
    clearTimer();
    const n = generateNumber(lv);
    setNumber(n);
    setInput('');
    setPhase(PHASE.SHOW);
    playSound('flash');
    const duration = showDuration(lv);
    setRemaining(Math.ceil(duration / 1000));
    let elapsed = 0;
    tickRef.current = setInterval(() => {
      elapsed += 1000;
      const left = Math.max(0, Math.ceil((duration - elapsed) / 1000));
      setRemaining(left);
      if (left === 1) {
        playSound('lastTick');
      } else if (left > 0) {
        playSound('tick');
      }
      if (elapsed >= duration) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
    }, 1000);
    timerRef.current = setTimeout(() => {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      setPhase(PHASE.INPUT);
      setTimeout(() => inputRef.current?.focus(), 50);
    }, duration);
  }

  async function submitAnswer(e) {
    e?.preventDefault();
    if (phase !== PHASE.INPUT) return;
    const correct = input.trim() === number;
    setLastCorrect(correct);
    if (correct) {
      setPhase(PHASE.RESULT);
      triggerFlash('correct');
      playSound('levelUp');
      timerRef.current = setTimeout(() => {
        const next = level + 1;
        setLevel(next);
        startLevel(next);
      }, 900);
    } else {
      const finalScore = level - 1;
      triggerFlash('wrong');
      playSound('wrong');
      setPhase(PHASE.OVER);
      setTimeout(() => playSound('gameOver'), 250);
      if (!savedRef.current && finalScore > 0) {
        savedRef.current = true;
        const result = await saveScore('number', finalScore);
        setSavedLocal(result.local);
        setSavedServer(result.server);
        setRefreshKey((k) => k + 1);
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
      title="Number Memory"
      subtitle="A number flashes on screen. Type it back. Each level adds one digit."
    >
      <div className={`card mb-6 flex min-h-[260px] flex-col items-center justify-center p-8 ${cardFx}`}>
        {phase === PHASE.IDLE && (
          <>
            <p className="mb-6 max-w-md text-center text-slate-300">
              Memorize the number, then type it back.
            </p>
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Start
            </button>
          </>
        )}

        {phase === PHASE.SHOW && (
          <>
            <p className="mb-2 text-sm font-semibold text-slate-400">Level {level}</p>
            <p key={number} className="my-4 text-5xl font-bold tracking-widest text-white fx-pop">
              {number}
            </p>
            <div className="mt-2 h-1 w-48 overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full bg-brand transition-all duration-1000 ease-linear"
                style={{
                  width: `${(remaining / Math.ceil(showDuration(level) / 1000)) * 100}%`,
                }}
              />
            </div>
          </>
        )}

        {phase === PHASE.INPUT && (
          <form onSubmit={submitAnswer} className="flex w-full max-w-xs flex-col items-center">
            <p className="mb-2 text-sm font-semibold text-slate-400">Level {level}</p>
            <p className="mb-4 text-slate-300">What was the number?</p>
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

        {phase === PHASE.RESULT && (
          <>
            <p className="text-2xl font-bold text-emerald-400 fx-pop">Correct!</p>
            <p className="mt-2 text-slate-300">Number was {number}</p>
          </>
        )}

        {phase === PHASE.OVER && (
          <>
            <h2 className="mb-2 text-2xl font-bold text-white">Game over</h2>
            <p className="text-slate-300">The number was <span className="font-bold text-white">{number}</span></p>
            <p className="text-slate-300">You typed <span className="font-bold text-white">{input || '-'}</span></p>
            <p className="my-4 text-5xl font-bold text-brand-light">Level {Math.max(0, level - 1)}</p>
            <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Play again
            </button>
          </>
        )}
      </div>

      <ScoreBoard game="number" refreshKey={refreshKey} />
    </GameLayout>
  );
}

function SaveStatus({ session, savedLocal, savedServer }) {
  if (!savedLocal && !savedServer) return null;
  if (session?.user) {
    return (
      <p className="mb-4 text-sm text-emerald-400">
        Score saved{savedServer ? '' : ' locally (could not reach server)'}.
      </p>
    );
  }
  return (
    <p className="mb-4 text-sm text-emerald-400">
      Score saved on this device. <span className="text-slate-400">Sign in to keep it across devices.</span>
    </p>
  );
}
