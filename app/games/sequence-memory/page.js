'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import SaveStatus from '@/components/games/SaveStatus';
import { saveScore } from '@/lib/saveScore';
import { playSound, playStep } from '@/lib/sounds';

const PHASE = {
  IDLE: 'idle',
  WATCH: 'watch',
  REPEAT: 'repeat',
  OVER: 'over',
};

const PADS = [
  { id: 0, color: 'bg-red-500', glow: 'bg-red-300', label: 'R' },
  { id: 1, color: 'bg-emerald-500', glow: 'bg-emerald-300', label: 'G' },
  { id: 2, color: 'bg-sky-500', glow: 'bg-sky-300', label: 'B' },
  { id: 3, color: 'bg-amber-400', glow: 'bg-amber-200', label: 'Y' },
];

export default function SequenceMemoryPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [sequence, setSequence] = useState([]);
  const [activePad, setActivePad] = useState(null);
  const [userIndex, setUserIndex] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const savedRef = useRef(false);
  const timersRef = useRef([]);

  function clearTimers() {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }

  useEffect(() => () => clearTimers(), []);

  function startGame() {
    clearTimers();
    savedRef.current = false;
    setSavedLocal(false);
    setSavedServer(false);
    setUserIndex(0);
    playSound('start');
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    playSequence(first);
  }

  function playSequence(seq) {
    setPhase(PHASE.WATCH);
    setActivePad(null);
    setUserIndex(0);
    clearTimers();
    const stepMs = Math.max(420, 900 - seq.length * 27);
    seq.forEach((pad, i) => {
      const onAt = 600 + i * stepMs;
      const offAt = onAt + Math.max(270, stepMs - 180);
      timersRef.current.push(
        setTimeout(() => {
          setActivePad(pad);
          playStep(pad);
        }, onAt)
      );
      timersRef.current.push(setTimeout(() => setActivePad(null), offAt));
    });
    timersRef.current.push(
      setTimeout(() => {
        setPhase(PHASE.REPEAT);
      }, 600 + seq.length * stepMs + 100)
    );
  }

  async function pressPad(id) {
    if (phase !== PHASE.REPEAT) return;
    setActivePad(id);
    playStep(id);
    setTimeout(() => setActivePad((p) => (p === id ? null : p)), 180);
    const expected = sequence[userIndex];
    if (id !== expected) {
      const finalScore = Math.max(0, sequence.length - 1);
      setPhase(PHASE.OVER);
      playSound('wrong');
      setTimeout(() => playSound('gameOver'), 250);
      if (!savedRef.current && finalScore > 0) {
        savedRef.current = true;
        const result = await saveScore('sequence', finalScore);
        setSavedLocal(result.local);
        setSavedServer(result.server);
        setRefreshKey((k) => k + 1);
      }
      return;
    }
    const nextIdx = userIndex + 1;
    if (nextIdx >= sequence.length) {
      playSound('levelUp');
      setUserIndex(0);
      const next = [...sequence, Math.floor(Math.random() * 4)];
      setSequence(next);
      timersRef.current.push(setTimeout(() => playSequence(next), 700));
    } else {
      setUserIndex(nextIdx);
    }
  }

  return (
    <GameLayout
      title="Sequence Memory"
      subtitle="Watch the pads light up in order, then click them in the same order."
    >
      <div className="card mb-6 p-6">
        <div className="mb-4 flex justify-between text-sm font-semibold text-slate-400">
          <span>
            Level:{' '}
            <span className="text-brand-light">
              {Math.max(1, sequence.length)}
            </span>
          </span>
          <span>
            {phase === PHASE.WATCH && 'Watch...'}
            {phase === PHASE.REPEAT && 'Your turn'}
          </span>
        </div>

        <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
          {PADS.map((p) => {
            const lit = activePad === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => pressPad(p.id)}
                disabled={phase !== PHASE.REPEAT}
                className={`aspect-square rounded-xl text-3xl font-bold text-white shadow-lg transition-transform duration-100 ${
                  lit ? `${p.glow} scale-95 fx-pop` : p.color
                } ${phase === PHASE.REPEAT ? 'hover:opacity-90' : 'opacity-80'}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {(phase === PHASE.IDLE || phase === PHASE.OVER) && (
          <div className="mt-6 flex flex-col items-center">
            {phase === PHASE.OVER && (
              <>
                <h2 className="mb-1 text-2xl font-bold text-white">Game over</h2>
                <p className="my-3 text-5xl font-bold text-brand-light">
                  Level {Math.max(0, sequence.length - 1)}
                </p>
                <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
              </>
            )}
            {phase === PHASE.IDLE && (
              <p className="mb-4 max-w-md text-center text-slate-300">
                Each round adds one step. One mistake and the game ends.
              </p>
            )}
            <button onClick={startGame} className="btn-primary px-6 py-3">
              {phase === PHASE.OVER ? 'Play again' : 'Start'}
            </button>
          </div>
        )}
      </div>

      <ScoreBoard game="sequence" refreshKey={refreshKey} />
    </GameLayout>
  );
}
