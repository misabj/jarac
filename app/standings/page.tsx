import {
  getActiveSeason,
  getLeaderboard,
  getHistoricalStats,
  getSeasonWithMostHistory,
  getMatches,
  getAllAwardsWithSeason,
  groupAwardsByPlayer,
  getSeasons,
} from '@/lib/queries';
import { Standings } from '@/components/Standings';
import { HistoricalReportTable } from '@/components/HistoricalReportTable';
import { SeasonFilterSelect } from '@/components/SeasonFilterSelect';
import { StatsLockedNotice } from '@/components/StatsLockedNotice';

export const revalidate = 300;

function mondayKey(playedAt: string) {
  const [year, month, day] = playedAt.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

export default async function StandingsPage({ searchParams }: { searchParams: Promise<{ season?: string }> }) {
  const sp = await searchParams;
  const [activeSeason, allAwards, seasons] = await Promise.all([
    getActiveSeason(),
    getAllAwardsWithSeason(),
    getSeasons(),
  ]);
  const selectedSeason = sp.season
    ? seasons.find((season) => season.id === Number(sp.season))
    : activeSeason;
  const targetSeason = selectedSeason ?? activeSeason;
  const statsVisible = targetSeason?.public_stats_enabled === 1;

  // Da li izabrana sezona ima utakmica?
  const [matches, stats] = targetSeason
    ? await Promise.all([
        getMatches(targetSeason.id),
        statsVisible ? getLeaderboard(targetSeason.id) : Promise.resolve([]),
      ])
    : [[], []];
  const hasCurrent = matches.length > 0;
  const seasonWeekCount = new Set(
    matches.filter((m) => m.is_counted === 1).map((m) => mondayKey(m.played_at))
  ).size;

  // Za izabranu sezonu bez pojedinačnih mečeva prikaži baš njen Excel izvještaj.
  // Fallback na najbogatiji izvještaj koristi se samo kada sezona nije eksplicitno izabrana.
  let historicalSeason = null;
  let historical: Awaited<ReturnType<typeof getHistoricalStats>> = [];
  if (statsVisible && !hasCurrent) {
    const selectedHistory = targetSeason ? await getHistoricalStats(targetSeason.id) : [];
    const hs = selectedHistory.length > 0
      ? targetSeason
      : sp.season
      ? null
      : await getSeasonWithMostHistory();
    if (hs) {
      historicalSeason = hs;
      historical = selectedHistory.length > 0 ? selectedHistory : await getHistoricalStats(hs.id);
    }
  }

  const displaySeason = statsVisible && !hasCurrent ? historicalSeason ?? targetSeason : targetSeason;

  if (!displaySeason) return <div className="p-8 text-center text-muted">Nema podataka.</div>;
  const awardsByPlayer = Object.fromEntries(
    groupAwardsByPlayer(allAwards.filter((award) => award.season_id === displaySeason.id))
  );

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 py-6 sm:py-8">
      <header className="mb-6 sm:mb-8 animate-fade-up">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="chip mb-3">
              <span className={`h-1.5 w-1.5 rounded-full animate-pulse ${statsVisible && hasCurrent ? 'bg-primary' : 'bg-warning'}`} />
              <span className={statsVisible && hasCurrent ? 'text-secondary' : 'text-warning'}>{displaySeason.name}</span>
              {statsVisible && !hasCurrent ? <span className="text-muted text-[10px] ml-1">• izveštaj</span> : null}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Tabela i <span className="text-gradient">rang liste</span>
            </h1>
            <p className="text-muted mt-2 text-sm sm:text-base">
              {!statsVisible
                ? 'Rang-liste će biti objavljene na polusezoni.'
                : hasCurrent
                ? 'Sve statistike, sortiranje po više kriterijuma.'
                : 'Pregled izveštaja prošle sezone — kliknite na zaglavlje za sortiranje.'}
            </p>
          </div>
          {seasons.length > 1 && (
            <div className="w-full lg:w-[320px]">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Sezona
              </div>
              <SeasonFilterSelect seasons={seasons} current={displaySeason.id} className="w-full" />
            </div>
          )}
        </div>
      </header>
      {!statsVisible ? (
        <StatsLockedNotice seasonName={displaySeason.name} />
      ) : hasCurrent ? (
        <Standings
          stats={stats}
          awardsByPlayer={awardsByPlayer}
          seasonWeekCount={seasonWeekCount}
          seasonName={displaySeason.name}
        />
      ) : (
        <HistoricalReportTable rows={historical} awardsByPlayer={awardsByPlayer} />
      )}
    </div>
  );
}
