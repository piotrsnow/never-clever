'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import SaveStatus from '@/components/games/SaveStatus';
import { saveScore } from '@/lib/saveScore';
import { playSound } from '@/lib/sounds';

const PHASE = { IDLE: 'idle', PLAY: 'play', OVER: 'over' };
const TARGETS = 30;
const TARGET_SIZE = 56;

function randomPos() {
  // Position is a percentage so it scales with arena size; keep some padding.
  return {
    x: 6 + Math.random() * 88,
    y: 6 + Math.random() * 88,
  };
}

export default function AimTrainerPage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const [elapsedMs, setElapsedMs] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const startRef = useRef(0);
  const tickRef = useRef(null);
  const savedRef = useRef(false);

  useEffect(() => () => clearInterval(tickRef.current), []);

  function startGame() {
    savedRef.current = false;
    setSavedLocal(false);
    setSavedServer(false);
    setHits(0);
    setMisses(0);
    setPos(randomPos());
    setPhase(PHASE.PLAY);
    setElapsedMs(0);
    startRef.current = performance.now();
    clearInterval(tickRef.current);
    tickRef.current = setInterval(() => {
      setElapsedMs(performance.now() - startRef.current);
    }, 50);
    playSound('start');
  }

  async function endGame(totalMs, totalHits) {
    clearInterval(tickRef.current);
    setPhase(PHASE.OVER);
    setTimeout(() => playSound('gameOver'), 200);
    const avgMs = totalMs / Math.max(1, totalHits);
    const score = Math.max(0, Math.round(1000 - avgMs));
    if (!savedRef.current && score > 0) {
      savedRef.current = true;
      const result = await saveScore('aim', Math.min(999, score));
      setSavedLocal(result.local);
      setSavedServer(result.server);
      setRefreshKey((k) => k + 1);
    }
  }

  function handleHit(e) {
    if (phase !== PHASE.PLAY) return;
    e.stopPropagation();
    playSound('click');
    const newHits = hits + 1;
    setHits(newHits);
    if (newHits >= TARGETS) {
      const total = performance.now() - startRef.current;
      setElapsedMs(total);
      endGame(total, newHits);
      return;
    }
    setPos(randomPos());
  }

  function handleMiss() {
    if (phase !== PHASE.PLAY) return;
    setMisses((m) => m + 1);
    playSound('flash');
  }

  const avgMs = hits > 0 ? Math.round(elapsedMs / hits) : 0;
  const finalScore = Math.min(999, Math.max(0, Math.round(1000 - avgMs)));

  return (
    <GameLayout
      title="Aim Trainer"
      subtitle={`Click ${TARGETS} targets as fast as you can. Lower average click time = higher score.`}
    >
      <div className="card mb-6 p-6">
        <div className="mb-4 flex justify-between text-sm font-semibold text-slate-400">
          <span>
            Hits: <span className="text-brand-light">{hits} / {TARGETS}</span>
          </span>
          <span>
            Misses: <span className="text-red-400">{misses}</span>
          </span>
          <span>
            Avg: <span className="text-brand-light">{hits > 0 ? `${avgMs} ms` : '-'}</span>
          </span>
        </div>

        <div
          onClick={handleMiss}
          className="relative mx-auto h-[400px] w-full max-w-2xl select-none overflow-hidden rounded-lg border border-slate-700 bg-slate-900"
        >
          {phase === PHASE.PLAY && (
            <button
              type="button"
              onClick={handleHit}
              style={{
                position: 'absolute',
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                width: TARGET_SIZE,
                height: TARGET_SIZE,
                transform: 'translate(-50%, -50%)',
              }}
              className="rounded-full bg-brand ring-4 ring-brand-light/50 transition-transform hover:scale-105 active:scale-95 fx-pulse"
              aria-label="target"
            />
          )}

          {phase === PHASE.IDLE && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="mb-4 max-w-md px-4 text-slate-300">
                {TARGETS} targets, one at a time. Misses do not end the round but they are tracked.
              </p>
              <button onClick={startGame} className="btn-primary px-6 py-3">
                Start
              </button>
            </div>
          )}

          {phase === PHASE.OVER && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <h2 className="mb-1 text-2xl font-bold text-white">Done</h2>
              <p className="text-slate-300">
                {(elapsedMs / 1000).toFixed(2)}s, avg {avgMs} ms / target
              </p>
              <p className="my-3 text-5xl font-bold text-brand-light">{finalScore}</p>
              <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
              <button onClick={startGame} className="btn-primary px-6 py-3">
                Play again
              </button>
            </div>
          )}
        </div>
      </div>

      <ScoreBoard game="aim" refreshKey={refreshKey} />
    </GameLayout>
  );
}
