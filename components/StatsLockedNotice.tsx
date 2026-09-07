import Link from 'next/link';

export function StatsLockedNotice({ seasonName, compact = false }: { seasonName: string; compact?: boolean }) {
  return (
    <section className={`card border-warning/30 bg-warning/[0.04] text-center ${compact ? 'p-5' : 'p-7 sm:p-10'}`}>
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-warning/30 bg-warning/10 text-2xl" aria-hidden>
        🔒
      </div>
      <h2 className="mt-4 font-display text-xl font-bold sm:text-2xl">Statistika je zaključana</h2>
      <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Golovi, asistencije, bodovi i MVP poredak za sezonu{' '}
        <span className="font-semibold text-text">{seasonName}</span> biće javno objavljeni na polusezoni.
      </p>
      {!compact ? (
        <Link href="/matches" className="btn-ghost mt-5 text-sm">
          Pogledaj utakmice →
        </Link>
      ) : null}
    </section>
  );
}
