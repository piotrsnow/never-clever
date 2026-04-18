'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import SaveStatus from '@/components/games/SaveStatus';
import { saveScore } from '@/lib/saveScore';
import { playSound } from '@/lib/sounds';

const PHASE = { IDLE: 'idle', PLAY: 'play', OVER: 'over' };
const ROUND_MS = 30000;

function nextProblem() {
  const op = ['+', '-', '*'][Math.floor(Math.random() * 3)];
  let a, b, answer;
  if (op === '+') {
    a = 2 + Math.floor(Math.random() * 48);
    b = 2 + Math.floor(Math.random() * 48);
    answer = a + b;
  } else if (op === '-') {
    a = 10 + Math.floor(Math.random() * 60);
    b = 2 + Math.floor(Math.random() * (a - 1));
    answer = a - b;
  } else {
    a = 2 + Math.floor(Math.random() * 11);
    b = 2 + Math.floor(Math.random() * 11);
    answer = a * b;
  }
  return { a, b, op, answer };
}

export default function MathSprintPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [problem, setProblem] = useState(nextProblem());
  const [input, setInput] = useState('');
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [remaining, setRemaining] = useState(ROUND_MS);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [flash, setFlash] = useState(null);
  const startRef = useRef(0);
  const tickRef = useRef(null);
  const flashTimerRef = useRef(null);
  const inputRef = useRef(null);
  const savedRef = useRef(false);
  const scoreRef = useRef(0);

  useEffect(() => () => {
    clearInterval(tickRef.current);
    clearTimeout(flashTimerRef.current);
  }, []);

  function triggerFlash(kind) {
    setFlash(kind);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 350);
  }

  function startGame() {
    savedRef.current = false;
    scoreRef.current = 0;
    setSavedLocal(false);
    setSavedServer(false);
    setScore(0);
    setMisses(0);
    setInput('');
    setProblem(nextProblem());
    setPhase(PHASE.PLAY);
    setRemaining(ROUND_MS);
    startRef.current = performance.now();
    clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      const left = Math.max(0, ROUND_MS - (performance.now() - startRef.current));
      setRemaining(left);
      if (left <= 0) {
        clearInterval(tickRef.current);
        endGame();
      }
    }, 80);
    playSound('start');
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  async function endGame() {
    setPhase(PHASE.OVER);
    setTimeout(() => playSound('gameOver'), 200);
    const finalScore = scoreRef.current;
    if (!savedRef.current && finalScore > 0) {
      savedRef.current = true;
      const result = await saveScore('math', finalScore);
      setSavedLocal(result.local);
      setSavedServer(result.server);
      setRefreshKey((k) => k + 1);
    }
  }

  function checkAnswer(value) {
    const n = parseInt(value, 10);
    if (!Number.isFinite(n)) return;
    if (n === problem.answer) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      setProblem(nextProblem());
      setInput('');
      triggerFlash('correct');
      playSound('correct');
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (phase !== PHASE.PLAY) return;
    const n = parseInt(input, 10);
    if (!Number.isFinite(n)) return;
    if (n === problem.answer) {
      checkAnswer(input);
    } else {
      setMisses((m) => m + 1);
      setInput('');
      triggerFlash('wrong');
      playSound('wrong');
    }
  }

  function handleChange(e) {
    const v = e.target.value.replace(/[^0-9-]/g, '');
    setInput(v);
    if (phase === PHASE.PLAY && v && !v.endsWith('-')) {
      const n = parseInt(v, 10);
      if (n === problem.answer) {
        checkAnswer(v);
      }
    }
  }

  const seconds = Math.ceil(remaining / 1000);
  const opChar = problem.op === '*' ? '\u00D7' : problem.op;
  const cardFx =
    flash === 'correct'
      ? 'fx-flash-correct'
      : flash === 'wrong'
        ? 'fx-flash-wrong fx-shake'
        : '';

  return (
    <GameLayout
      title="Math Sprint"
      subtitle="Solve as many equations as you can in 30 seconds. Right answer auto-advances; wrong answer counts as a miss."
    >
      <div className={`card mb-6 p-6 ${cardFx}`}>
        <div className="mb-4 flex justify-between text-sm font-semibold text-slate-400">
          <span>
            Time:{' '}
            <span className={seconds <= 5 ? 'text-red-400' : 'text-brand-light'}>
              {seconds}s
            </span>
          </span>
          <span>
            Score: <span className="text-brand-light">{score}</span>
          </span>
          <span>
            Misses: <span className="text-red-400">{misses}</span>
          </span>
        </div>

        <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-slate-700">
          <div
            className="h-full bg-brand transition-all duration-100 ease-linear"
            style={{ width: `${(remaining / ROUND_MS) * 100}%` }}
          />
        </div>

        {phase === PHASE.IDLE && (
          <div className="flex flex-col items-center py-6">
            <p className="mb-6 max-w-md text-center text-slate-300">
              Addition, subtraction and small multiplication. You have 30 seconds.
              Type the answer and hit Enter (or it auto-submits when correct).
            </p>
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Start
            </button>
          </div>
        )}

        {phase === PHASE.PLAY && (
          <form onSubmit={handleSubmit} className="flex flex-col items-center py-4">
            <p
              key={`${problem.a}${problem.op}${problem.b}`}
              className="my-4 text-5xl font-bold text-white fx-pop"
            >
              {problem.a} {opChar} {problem.b} = ?
            </p>
            <input
              ref={inputRef}
              inputMode="numeric"
              value={input}
              onChange={handleChange}
              className="input mb-4 max-w-[180px] text-center text-2xl tracking-widest"
              autoFocus
            />
            <p className="text-xs text-slate-500">Press Enter to submit</p>
          </form>
        )}

        {phase === PHASE.OVER && (
          <div className="flex flex-col items-center py-6">
            <h2 className="mb-2 text-2xl font-bold text-white">Time!</h2>
            <p className="my-3 text-5xl font-bold text-brand-light">{score}</p>
            <p className="mb-4 text-sm text-slate-400">
              correct{misses > 0 ? `, ${misses} misses` : ''}
            </p>
            <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Play again
            </button>
          </div>
        )}
      </div>

      <ScoreBoard game="math" refreshKey={refreshKey} />
    </GameLayout>
  );
}
