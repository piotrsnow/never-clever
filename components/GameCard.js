import Link from 'next/link';

export default function GameCard({ href, title, description, icon }) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-xl border border-surface-border bg-surface-card p-6 text-slate-100 shadow-lg shadow-black/30 transition hover:-translate-y-1 hover:border-brand/60 hover:bg-surface-elev"
    >
      <div className="mb-3 text-4xl text-brand">{icon}</div>
      <h3 className="mb-2 text-xl font-bold group-hover:text-brand-light">{title}</h3>
      <p className="text-sm text-slate-400">{description}</p>
      <div className="mt-4 inline-flex items-center text-sm font-semibold text-brand">
        Play now
        <span className="ml-1 transition group-hover:translate-x-1">&rarr;</span>
      </div>
    </Link>
  );
}
