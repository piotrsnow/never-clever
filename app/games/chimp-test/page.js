'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import { saveScore } from '@/lib/saveScore';
import { playSound, playStep } from '@/lib/sounds';

const ROWS = 5;
const COLS = 10;
const TOTAL_CELLS = ROWS * COLS;
const START_NUMBERS = 4;
const MAX_STRIKES = 3;

const PHASE = {
  IDLE: 'idle',
  REVEAL: 'reveal',
  PLAY: 'play',
  ROUND_OVER: 'round_over',
  OVER: 'over',
};

function generateBoard(count) {
  const positions = Array.from({ length: TOTAL_CELLS }, (_, i) => i);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  const chosen = positions.slice(0, count);
  const board = Array(TOTAL_CELLS).fill(null);
  chosen.forEach((pos, idx) => {
    board[pos] = idx + 1;
  });
  return board;
}

export default function ChimpTestPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [count, setCount] = useState(START_NUMBERS);
  const [board, setBoard] = useState([]);
  const [revealed, setRevealed] = useState(true);
  const [next, setNext] = useState(1);
  const [strikes, setStrikes] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [flash, setFlash] = useState(null);
  const [wrongIdx, setWrongIdx] = useState(null);
  const savedRef = useRef(false);
  const flashTimerRef = useRef(null);
  const wrongTimerRef = useRef(null);

  useEffect(() => () => {
    clearTimeout(flashTimerRef.current);
    clearTimeout(wrongTimerRef.current);
  }, []);

  function triggerFlash(kind) {
    setFlash(kind);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 600);
  }

  function startGame() {
    savedRef.current = false;
    setSavedLocal(false);
    setSavedServer(false);
    setStrikes(0);
    playSound('start');
    startRound(START_NUMBERS);
  }

  function startRound(c) {
    setCount(c);
    setBoard(generateBoard(c));
    setRevealed(true);
    setNext(1);
    setPhase(PHASE.REVEAL);
    playSound('reveal');
  }

  function handleCellClick(idx) {
    if (phase !== PHASE.REVEAL && phase !== PHASE.PLAY) return;
    const value = board[idx];
    if (value == null) return;

    if (phase === PHASE.REVEAL) {
      if (value !== 1) {
        return registerStrike(idx);
      }
      setRevealed(false);
      const newBoard = [...board];
      newBoard[idx] = null;
      setBoard(newBoard);
      playStep(0);
      const nextVal = 2;
      if (nextVal > count) {
        return finishRound();
      }
      setNext(nextVal);
      setPhase(PHASE.PLAY);
      return;
    }

    if (phase === PHASE.PLAY) {
      if (value !== next) {
        return registerStrike(idx);
      }
      const newBoard = [...board];
      newBoard[idx] = null;
      setBoard(newBoard);
      playStep(value - 1);
      const nextVal = next + 1;
      if (nextVal > count) {
        return finishRound();
      }
      setNext(nextVal);
    }
  }

  function finishRound() {
    setPhase(PHASE.ROUND_OVER);
    triggerFlash('correct');
    playSound('levelUp');
    setTimeout(() => startRound(count + 1), 700);
  }

  async function registerStrike(idx) {
    triggerFlash('wrong');
    playSound('wrong');
    setWrongIdx(idx);
    clearTimeout(wrongTimerRef.current);
    wrongTimerRef.current = setTimeout(() => setWrongIdx(null), 400);
    const newStrikes = strikes + 1;
    setStrikes(newStrikes);
    if (newStrikes >= MAX_STRIKES) {
      const finalScore = Math.max(0, count - 1);
      setPhase(PHASE.OVER);
      setTimeout(() => playSound('gameOver'), 250);
      if (!savedRef.current && finalScore > 0) {
        savedRef.current = true;
        const result = await saveScore('chimp', finalScore);
        setSavedLocal(result.local);
        setSavedServer(result.server);
        setRefreshKey((k) => k + 1);
      }
    } else {
      setTimeout(() => startRound(count), 450);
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
      title="Chimp Test"
      subtitle="Click the numbers in order, lowest first. After your first click the rest disappear."
    >
      <div className={`card mb-6 p-6 ${cardFx}`}>
        {phase === PHASE.IDLE && (
          <div className="flex flex-col items-center py-6">
            <p className="mb-6 max-w-md text-center text-slate-300">
              Numbers will appear on a 10 x 5 grid. Click them from low to high.
              Three mistakes and you are out.
            </p>
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Start
            </button>
          </div>
        )}

        {phase !== PHASE.IDLE && phase !== PHASE.OVER && (
          <>
            <div className="mb-4 flex justify-between text-sm font-semibold text-slate-400">
              <span>
                Numbers: <span className="text-brand-light">{count}</span>
              </span>
              <span>
                Strikes: <span className="text-red-400">{strikes} / {MAX_STRIKES}</span>
              </span>
            </div>
            <div
              className="mx-auto grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
                maxWidth: 720,
              }}
            >
              {board.map((cell, idx) => (
                <Cell
                  key={idx}
                  value={cell}
                  showValue={cell != null && (revealed || cell === 1)}
                  wrong={wrongIdx === idx}
                  onClick={() => handleCellClick(idx)}
                />
              ))}
            </div>
            {phase === PHASE.PLAY && (
              <p className="mt-4 text-center text-sm text-slate-400">
                Click <span className="font-bold text-brand-light">{next}</span> next.
              </p>
            )}
          </>
        )}

        {phase === PHASE.OVER && (
          <div className="flex flex-col items-center py-6">
            <h2 className="mb-2 text-2xl font-bold text-white">Game over</h2>
            <p className="my-4 text-5xl font-bold text-brand-light">{Math.max(0, count - 1)}</p>
            <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Play again
            </button>
          </div>
        )}
      </div>

      <ScoreBoard game="chimp" refreshKey={refreshKey} />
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

function Cell({ value, showValue, wrong, onClick }) {
  const empty = value == null;
  return (
    <button
      type="button"
      onClick={empty ? undefined : onClick}
      disabled={empty}
      className={
        'aspect-square rounded-md text-lg font-bold transition ' +
        (empty
          ? 'invisible'
          : showValue
            ? 'bg-brand text-white hover:bg-brand-dark'
            : 'bg-slate-700 text-transparent hover:bg-slate-600') +
        (wrong ? ' fx-shake !bg-red-500 text-white' : '')
      }
    >
      {showValue ? value : '?'}
    </button>
  );
}
