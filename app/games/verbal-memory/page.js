'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import GameLayout from '@/components/games/GameLayout';
import ScoreBoard from '@/components/ScoreBoard';
import { WORDS } from '@/lib/words';
import { saveScore } from '@/lib/saveScore';
import { playSound } from '@/lib/sounds';

const STATES = { IDLE: 'idle', PLAYING: 'playing', OVER: 'over' };
const MAX_LIVES = 3;

export default function VerbalMemoryPage() {
  const { data: session } = useSession();
  const [state, setState] = useState(STATES.IDLE);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [word, setWord] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [savedLocal, setSavedLocal] = useState(false);
  const [savedServer, setSavedServer] = useState(false);
  const [flash, setFlash] = useState(null);
  const [wordPop, setWordPop] = useState(0);
  const savedRef = useRef(false);
  const flashTimerRef = useRef(null);

  const seenRef = useRef(new Set());
  const unseenRef = useRef([]);

  useEffect(() => () => clearTimeout(flashTimerRef.current), []);

  function triggerFlash(kind) {
    setFlash(kind);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 600);
  }

  function startGame() {
    seenRef.current = new Set();
    unseenRef.current = shuffle([...WORDS]);
    setScore(0);
    setLives(MAX_LIVES);
    setSavedLocal(false);
    setSavedServer(false);
    savedRef.current = false;
    setState(STATES.PLAYING);
    setWord(pickNextWord(seenRef, unseenRef));
    setWordPop((n) => n + 1);
    playSound('start');
  }

  async function endGame(finalScore) {
    setState(STATES.OVER);
    playSound('gameOver');
    if (savedRef.current || finalScore <= 0) return;
    savedRef.current = true;
    const result = await saveScore('verbal', finalScore);
    setSavedLocal(result.local);
    setSavedServer(result.server);
    setRefreshKey((k) => k + 1);
  }

  function answer(claimSeen) {
    if (state !== STATES.PLAYING) return;
    const isSeen = seenRef.current.has(word);
    const correct = isSeen === claimSeen;

    if (correct) {
      const newScore = score + 1;
      setScore(newScore);
      seenRef.current.add(word);
      const next = pickNextWord(seenRef, unseenRef);
      setWord(next);
      setWordPop((n) => n + 1);
      triggerFlash('correct');
      playSound('correct');
    } else {
      const newLives = lives - 1;
      setLives(newLives);
      seenRef.current.add(word);
      triggerFlash('wrong');
      playSound('wrong');
      if (newLives <= 0) {
        endGame(score);
        return;
      }
      const next = pickNextWord(seenRef, unseenRef);
      setWord(next);
      setWordPop((n) => n + 1);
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
      title="Verbal Memory"
      subtitle="Mark each word as SEEN if it has appeared before, NEW if it is new."
    >
      <div className={`card mb-6 flex flex-col items-center p-8 ${cardFx}`}>
        {state === STATES.IDLE && (
          <>
            <p className="mb-6 max-w-md text-center text-slate-300">
              You start with 3 lives. The game ends when you lose them all.
            </p>
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Start
            </button>
          </>
        )}

        {state === STATES.PLAYING && (
          <>
            <div className="mb-6 flex w-full justify-between text-sm font-semibold text-slate-400">
              <span>Lives: <Hearts count={lives} /></span>
              <span>Score: <span className="text-brand-light">{score}</span></span>
            </div>
            <p key={wordPop} className="my-6 text-5xl font-bold text-white fx-pop">
              {word}
            </p>
            <div className="mt-6 flex gap-4">
              <button
                onClick={() => answer(true)}
                className="rounded-md border-2 border-brand bg-transparent px-8 py-3 font-bold text-brand-light hover:bg-brand/10"
              >
                SEEN
              </button>
              <button
                onClick={() => answer(false)}
                className="rounded-md border-2 border-brand bg-brand px-8 py-3 font-bold text-white hover:bg-brand-dark"
              >
                NEW
              </button>
            </div>
          </>
        )}

        {state === STATES.OVER && (
          <>
            <h2 className="mb-2 text-2xl font-bold text-white">Game over</h2>
            <p className="mb-6 text-5xl font-bold text-brand-light">{score}</p>
            <SaveStatus session={session} savedLocal={savedLocal} savedServer={savedServer} />
            <button onClick={startGame} className="btn-primary px-6 py-3">
              Play again
            </button>
          </>
        )}
      </div>

      <ScoreBoard game="verbal" refreshKey={refreshKey} />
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

function Hearts({ count }) {
  return (
    <span className="ml-1 text-red-400">
      {Array.from({ length: count }).map((_, i) => '\u2764').join(' ')}
    </span>
  );
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickNextWord(seenRef, unseenRef) {
  const seen = seenRef.current;
  const unseen = unseenRef.current;
  const showSeen = seen.size > 0 && Math.random() < 0.5;
  if (showSeen) {
    const arr = Array.from(seen);
    return arr[Math.floor(Math.random() * arr.length)];
  }
  if (unseen.length === 0) {
    if (seen.size === 0) return WORDS[0];
    const arr = Array.from(seen);
    return arr[Math.floor(Math.random() * arr.length)];
  }
  return unseen.pop();
}
