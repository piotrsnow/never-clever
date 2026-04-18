'use client';

export default function SaveStatus({ session, savedLocal, savedServer }) {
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
      Score saved on this device.{' '}
      <span className="text-slate-400">Sign in to keep it across devices.</span>
    </p>
  );
}
