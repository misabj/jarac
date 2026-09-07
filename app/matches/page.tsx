import Link from 'next/link';
import { getActiveSeason, getHistoricalStats, getMatches, getSeasons } from '@/lib/queries';
import { MatchCard } from '@/components/MatchCard';
import { SeasonFilterSelect } from '@/components/SeasonFilterSelect';

export const revalidate = 300;

export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const sp = await searchParams;
  const [seasons, active] = await Promise.all([getSeasons(), getActiveSeason()]);
  const seasonId = sp.season ? Number(sp.season) : active?.id;

  const [matches, historicalStats] = seasonId
    ? await Promise.all([getMatches(seasonId), getHistoricalStats(seasonId)])
    : [[], []];
  const currentSeason = seasons.find((s) => s.id === seasonId);

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 py-6 sm:py-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8 animate-fade-up">
        <div>
          <div className="chip mb-3">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary animate-pulse" />
            {currentSeason?.name ?? 'Sve sezone'}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">Utakmice</h1>
          <p className="text-muted mt-2 text-sm sm:text-base">Ukupno {matches.length} odigranih u prikazu.</p>
        </div>
        {seasons.length > 1 && <SeasonFilterSelect seasons={seasons} current={seasonId} />}
      </header>

      {matches.length === 0 ? (
        <div className="card p-8 sm:p-12 text-center text-muted text-sm sm:text-base">
          {historicalStats.length > 0 ? (
            <>
              <p>Za ovu sezonu dostupna je zbirna statistika, bez pojedinačnih izvještaja utakmica.</p>
              <Link href={`/standings?season=${seasonId}`} className="btn-primary mt-5 inline-flex">
                Pogledaj statistiku sezone
              </Link>
            </>
          ) : (
            'Još uvek nema unetih utakmica u ovoj sezoni.'
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 stagger">
          {matches.map((m) => (
            <div key={m.id} className="stagger-item">
              <MatchCard match={m} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
