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
  WAIT: 'wait',
  GO: 'go',
  RESULT: 'result',
  TOO_SOON: 'too_soon',
  OVER: 'over',
};

const TOTAL_TRIALS = 5;

function randomDelay() {
  return 1500 + Math.random() * 2500;
}

export default function ReactionTimePage() {
  const { data: session } = useSession();
  const [phase, setPhase] = useState(PHASE.IDLE);
  const [trial, setTrial] = useState(0);
  const [results, setResults] = useState([]);
  const [lastMs, setLastMs] = useState(null);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const startTimeRef = useRef(0);
  const goTimerRef = useRef(null);
  const savedRef = useRef(false);

  useEffect(() => () => clearTimeout(goTimerRef.current), []);

  function beginTrial() {
    setPhase(PHASE.WAIT);
    setLastMs(null);
    clearTimeout(goTimerRef.current);
    goTimerRef.current = setTimeout(() => {
      startTimeRef.current = performance.now();
      setPhase(PHASE.GO);
      playSound('flash');
    }, randomDelay());
  }

  function startGame() {
    savedRef.current = false;
    setSavedLocal(false);
    setSavedServer(false);
    setResults([]);
    setTrial(1);
    playSound('start');
    beginTrial();
  }

  async function handleClick() {
    if (phase === PHASE.IDLE || phase === PHASE.OVER) return;

    if (phase === PHASE.WAIT) {
      clearTimeout(goTimerRef.current);
      setPhase(PHASE.TOO_SOON);
      playSound('wrong');
      return;
    }

    if (phase === PHASE.TOO_SOON) {
      beginTrial();
      return;
    }

    if (phase === PHASE.GO) {
      const ms = Math.round(performance.now() - startTimeRef.current);
      setLastMs(ms);
      const updated = [...results, ms];
      setResults(updated);
      playSound('correct');
      if (updated.length >= TOTAL_TRIALS) {
        const avg = Math.round(updated.reduce((a, b) => a + b, 0) / updated.length);
        const score = Math.max(0, 600 - avg);
        setPhase(PHASE.OVER);
        setTimeout(() => playSound('gameOver'), 250);
        if (!savedRef.current && score > 0) {
          savedRef.current = true;
          const result = await saveScore('reaction', score);
          setSavedLocal(result.local);
          setSavedServer(result.server);
          setRefreshKey((k) => k + 1);
        }
      } else {
        setPhase(PHASE.RESULT);
      }
      return;
    }

    if (phase === PHASE.RESULT) {
      setTrial((t) => t + 1);
      beginTrial();
    }
  }

  const avg = results.length
    ? Math.round(results.reduce((a, b) => a + b, 0) / results.length)
    : 0;
  const finalScore = Math.max(0, 600 - avg);

  let bg = 'bg-slate-700';
  let label = '';
  let sub = '';
  let cursor = 'cursor-default';

  switch (phase) {
    case PHASE.IDLE:
      bg = 'bg-slate-700';
      label = 'Reaction Time';
      sub = 'Click Start, then click as fast as you can when the box turns green.';
      break;
    case PHASE.WAIT:
      bg = 'bg-red-600';
      label = 'Wait...';
      sub = 'Click as soon as it turns GREEN. Not before!';
      cursor = 'cursor-pointer';
      break;
    case PHASE.GO:
      bg = 'bg-emerald-500';
      label = 'CLICK!';
      sub = '';
      cursor = 'cursor-pointer';
      break;
    case PHASE.RESULT:
      bg = 'bg-sky-700';
      label = `${lastMs} ms`;
      sub = 'Click anywhere to continue';
      cursor = 'cursor-pointer';
      break;
    case PHASE.TOO_SOON:
      bg = 'bg-amber-600';
      label = 'Too soon!';
      sub = 'Click to retry this trial';
      cursor = 'cursor-pointer';
      break;
    case PHASE.OVER:
      bg = 'bg-slate-700';
      label = `${avg} ms avg`;
      sub = `Score: ${finalScore}`;
      break;
    default:
      break;
  }

  return (
    <GameLayout
      title="Reaction Time"
      subtitle="Five trials. When the box turns green, click as fast as you can. Lower ms = higher score."
    >
      <div className="card mb-6 p-6">
        <div className="mb-4 flex justify-between text-sm font-semibold text-slate-400">
          <span>
            Trial:{' '}
            <span className="text-brand-light">
              {Math.min(trial || 0, TOTAL_TRIALS)} / {TOTAL_TRIALS}
            </span>
          </span>
          <span>
            Avg: <span className="text-brand-light">{avg ? `${avg} ms` : '-'}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={
            phase === PHASE.IDLE || phase === PHASE.OVER ? undefined : handleClick
          }
          className={`flex h-72 w-full select-none flex-col items-center justify-center rounded-lg ${bg} text-white transition-colors ${cursor}`}
        >
          <p className="text-3xl font-bold">{label}</p>
          {sub && <p className="mt-2 max-w-xs text-center text-sm opacity-90">{sub}</p>}
        </button>

        {results.length > 0 && phase !== PHASE.IDLE && (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {results.map((ms, i) => (
              <span
                key={i}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-slate-200"
              >
                #{i + 1}: {ms} ms
              </span>
            ))}
          </div>
        )}

        {(phase === PHASE.IDLE || phase === PHASE.OVER) && (
          <div className="mt-6 flex flex-col items-center">
            {phase === PHASE.OVER && (
              <>
                <p className="my-3 text-5xl font-bold text-brand-light">{finalScore}</p>
                <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
              </>
            )}
            <button onClick={startGame} className="btn-primary px-6 py-3">
              {phase === PHASE.OVER ? 'Play again' : 'Start'}
            </button>
          </div>
        )}
      </div>

      <ScoreBoard game="reaction" refreshKey={refreshKey} />
    </GameLayout>
  );
}
