import Link from 'next/link';

export default function GameLayout({ title, subtitle, children }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/" className="text-sm text-slate-400 hover:text-white">
        &larr; Back to games
      </Link>
      <h1 className="mt-2 text-3xl font-bold text-white">{title}</h1>
      {subtitle && <p className="mb-6 text-slate-300">{subtitle}</p>}
      {children}
    </div>
  );
}
