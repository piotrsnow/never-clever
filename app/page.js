import GameCard from '@/components/GameCard';
import { GAMES } from '@/lib/games';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <section className="mb-10 text-center">
        <h1 className="mb-3 text-4xl font-bold text-white sm:text-5xl">
          How clever are you, really?
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-slate-300">
          Nine short brain games. Your scores are saved on this device automatically &mdash;
          sign in to keep them across devices and join the leaderboard.
        </p>
      </section>

      <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((g) => (
          <GameCard
            key={g.key}
            href={g.href}
            title={g.title}
            icon={g.icon}
            description={g.description}
          />
        ))}
      </section>
    </div>
  );
}
