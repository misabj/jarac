/**
 * Builds the payloads of the mobile API from the same queries the website uses,
 * following the same visibility rules (season stats can be locked until mid-season).
 */

import {
  getActiveSeason,
  getSeasons,
  getLeaderboard,
  getLatestMatch,
  getUpcomingMatches,
  getMatchPlayers,
  getMatchLineupPlayers,
  getMatches,
  getMatchById,
  getHistoricalStats,
  getSeasonWithMostHistory,
  getAllAwardsWithSeason,
  getPlayers,
  getPlayerBySlug,
  getPlayerMatchHistory,
  getHistoricalForPlayer,
  getGalleryImages,
  type AwardWithSeason,
} from '../queries';
import type {
  Season,
  Match,
  MatchPlayerWithPlayer,
  PlayerSeasonStats,
  HistoricalPlayerStats,
} from '../types';
import { isSummerDevelopmentLeague } from '../seasonLabels';
import { PLAYER_SKILL_FIELDS, PLAYER_SKILL_LABELS, hasAnyPlayerSkill } from '../playerSkills';
import { belgradeLocalToIso, matchStatus } from './time';
import type {
  ApiSeason,
  ApiMatch,
  ApiMatchPlayer,
  ApiLineup,
  ApiTeamLineup,
  ApiLeader,
  ApiStandingRow,
  ApiAward,
  HomePayload,
  StandingsPayload,
  PlayersPayload,
  PlayerPayload,
  MatchesPayload,
  MatchPayload,
  GalleryPayload,
} from './types';

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export function toApiSeason(s: Season): ApiSeason {
  return {
    id: Number(s.id),
    name: s.name,
    is_active: Number(s.is_active) === 1,
    stats_visible: Number(s.public_stats_enabled) === 1,
    is_summer_league: isSummerDevelopmentLeague(s),
  };
}

export function toApiMatch(m: Match): ApiMatch {
  const status = matchStatus(m.played_at);
  const winner =
    status !== 'finished'
      ? null
      : m.result_type === 'white_win'
        ? 'white'
        : m.result_type === 'colored_win'
          ? 'colored'
          : 'draw';
  return {
    id: Number(m.id),
    season_id: Number(m.season_id),
    match_number: String(m.match_number),
    played_at: m.played_at,
    starts_at: belgradeLocalToIso(m.played_at),
    venue: m.venue,
    selector_name: m.selector_name,
    white_score: Number(m.white_score),
    colored_score: Number(m.colored_score),
    result_type: m.result_type,
    is_counted: Number(m.is_counted) === 1,
    status,
    winner,
  };
}

function toApiMatchPlayer(p: MatchPlayerWithPlayer): ApiMatchPlayer {
  return {
    entry_id: Number(p.id),
    id: Number(p.player_id),
    player_id: Number(p.player_id),
    slug: p.slug,
    display_name: p.display_name,
    nickname: p.nickname,
    photo_url: p.photo_url,
    team: p.team,
    goals: Number(p.goals || 0),
    assists: Number(p.assists || 0),
    own_goals: Number(p.own_goals || 0),
    rating: p.rating == null ? null : Number(p.rating),
    is_mvp: Number(p.is_mvp) === 1,
    is_attacking_mvp: Number(p.is_attacking_mvp) === 1,
    is_defensive_mvp: Number(p.is_defensive_mvp) === 1,
    comment: p.comment,
    lineup_position: p.lineup_position,
  };
}

function toApiAward(a: AwardWithSeason): ApiAward {
  return {
    id: Number(a.id),
    type: a.type,
    title: a.title,
    description: a.description,
    season_id: Number(a.season_id),
    season_name: a.season_name,
    player_id: Number(a.player_id),
  };
}

function toStandingRow(s: PlayerSeasonStats): ApiStandingRow {
  return {
    id: s.player_id,
    slug: s.slug,
    display_name: s.display_name,
    nickname: s.nickname,
    photo_url: s.photo_url,
    skill_total: s.skill_total,
    matches_played: s.matches_played,
    counted_matches: s.counted_matches,
    counted_weeks: s.counted_weeks,
    attack_mvp_count: s.attack_mvp_count,
    defense_mvp_count: s.defense_mvp_count,
    goals: s.goals,
    assists: s.assists,
    own_goals: s.own_goals,
    wins: s.wins,
    draws: s.draws,
    losses: s.losses,
    points: s.points,
    goals_per_match: round(s.goals_per_match),
    assists_per_match: round(s.assists_per_match),
    goals_plus_assists: s.goals_plus_assists,
    goals_plus_assists_per_match: round(s.goals_plus_assists_per_match),
    points_per_match: round(s.points_per_match),
    mvp_score: round(s.mvp_score),
  };
}

/** Same conversion the website's players page uses for imported season reports. */
function historicalToStandingRow(h: HistoricalPlayerStats): ApiStandingRow {
  const n = (v: unknown) => Number(v ?? 0) || 0;
  return {
    id: Number(h.player_id),
    slug: h.slug,
    display_name: h.display_name,
    nickname: h.nickname,
    photo_url: h.photo_url,
    skill_total: n(h.skill_total),
    matches_played: n(h.matches_played),
    counted_matches: n(h.matches_played),
    counted_weeks: n(h.matches_played),
    attack_mvp_count: 0,
    defense_mvp_count: 0,
    goals: n(h.goals),
    assists: n(h.assists),
    own_goals: n(h.own_goals),
    wins: n(h.wins),
    draws: n(h.draws),
    losses: n(h.losses),
    points: n(h.points),
    goals_per_match: round(n(h.goals_per_match)),
    assists_per_match: round(n(h.assists_per_match)),
    goals_plus_assists: n(h.goals_plus_assists),
    goals_plus_assists_per_match: round(n(h.goals_plus_assists_per_match)),
    points_per_match: round(n(h.points_per_match)),
    mvp_score: round(
      n(h.wins) * 5.0 + n(h.draws) * 2.0 + n(h.goals) * 1.5 + n(h.assists) * 1.0 - n(h.losses) * 2.0
    ),
  };
}

function round(value: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round((Number(value) || 0) * f) / f;
}

// ---------------------------------------------------------------------------
// Lineups (same rules as components/UpcomingMatchPitch.tsx)
// ---------------------------------------------------------------------------

const STARTER_POSITIONS = ['goalkeeper', 'defense_top', 'defense_bottom', 'attack_top', 'attack_bottom'] as const;

function isReserve(p: ApiMatchPlayer): boolean {
  if (p.lineup_position) return p.lineup_position === 'reserve';
  return (p.comment ?? '').toLowerCase().includes('reserve');
}

function splitTeam(players: ApiMatchPlayer[]): ApiTeamLineup {
  const reserves = players.filter(isReserve);
  const assigned = new Map<string, ApiMatchPlayer>();
  const automatic: ApiMatchPlayer[] = [];
  for (const p of players.filter((x) => !isReserve(x))) {
    const pos = p.lineup_position;
    if (pos && (STARTER_POSITIONS as readonly string[]).includes(pos) && !assigned.has(pos)) {
      assigned.set(pos, p);
    } else {
      automatic.push(p);
    }
  }
  const ordered = STARTER_POSITIONS.map((pos) => assigned.get(pos) ?? automatic.shift())
    .filter((p): p is ApiMatchPlayer => Boolean(p))
    .concat(automatic);
  return { starters: ordered.slice(0, 5), reserves: [...ordered.slice(5), ...reserves] };
}

function buildLineup(players: ApiMatchPlayer[]): ApiLineup {
  const white = players.filter((p) => p.team === 'white');
  const colored = players.filter((p) => p.team === 'colored');
  return {
    white: splitTeam(white),
    colored: splitTeam(colored),
    has_lineups: white.length > 0 || colored.length > 0,
  };
}

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

function topBy(rows: ApiStandingRow[], pick: (r: ApiStandingRow) => number, limit = 5): ApiLeader[] {
  return rows
    .filter((r) => pick(r) > 0)
    .sort((a, b) => pick(b) - pick(a) || a.display_name.localeCompare(b.display_name, 'sr'))
    .slice(0, limit)
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      display_name: r.display_name,
      nickname: r.nickname,
      photo_url: r.photo_url,
      value: pick(r),
    }));
}

export async function buildHome(): Promise<HomePayload> {
  const season = await getActiveSeason();
  if (!season) {
    return {
      season: null,
      stats_visible: false,
      matches_played: 0,
      players_count: null,
      goals_count: null,
      next_kickoffs: [],
      upcoming: null,
      latest: null,
      leaders: null,
    };
  }

  const statsVisible = Number(season.public_stats_enabled) === 1;
  const [stats, latest, upcomingMatches, allMatches] = await Promise.all([
    statsVisible ? getLeaderboard(season.id) : Promise.resolve([] as PlayerSeasonStats[]),
    getLatestMatch(season.id),
    getUpcomingMatches(season.id, 3),
    getMatches(season.id),
  ]);
  const upcoming = upcomingMatches[0] ?? null;

  const [latestPlayers, upcomingPlayers] = await Promise.all([
    latest ? getMatchPlayers(latest.id) : Promise.resolve([] as MatchPlayerWithPlayer[]),
    upcoming ? getMatchLineupPlayers(upcoming.id) : Promise.resolve([] as MatchPlayerWithPlayer[]),
  ]);

  const matchesPlayed = allMatches.filter((m) => matchStatus(m.played_at) === 'finished').length;
  const rows = stats.map(toStandingRow);
  const hasStats = statsVisible && rows.length > 0;

  return {
    season: toApiSeason(season),
    stats_visible: statsVisible,
    matches_played: matchesPlayed,
    players_count: hasStats ? rows.filter((r) => r.matches_played > 0).length : null,
    goals_count: hasStats ? rows.reduce((acc, r) => acc + r.goals, 0) : null,
    next_kickoffs: upcomingMatches.map((m) => belgradeLocalToIso(m.played_at)),
    upcoming: upcoming
      ? { match: toApiMatch(upcoming), lineup: buildLineup(upcomingPlayers.map(toApiMatchPlayer)) }
      : null,
    latest: latest ? { match: toApiMatch(latest), players: latestPlayers.map(toApiMatchPlayer) } : null,
    leaders: hasStats
      ? {
          scorers: topBy(rows, (r) => r.goals),
          assists: topBy(rows, (r) => r.assists),
          mvp: topBy(rows, (r) => r.mvp_score),
          presence: topBy(rows, (r) => r.matches_played),
          points: topBy(rows, (r) => r.points),
        }
      : null,
  };
}

export async function buildStandings(requestedSeasonId: number | null): Promise<StandingsPayload> {
  const [active, seasons, awards] = await Promise.all([
    getActiveSeason(),
    getSeasons(),
    getAllAwardsWithSeason(),
  ]);
  const requested = requestedSeasonId ? seasons.find((s) => Number(s.id) === requestedSeasonId) : null;
  const target = requested ?? active;
  const apiSeasons = seasons.map(toApiSeason);

  const empty: StandingsPayload = {
    seasons: apiSeasons,
    season: target ? toApiSeason(target) : null,
    mode: 'empty',
    report_season: null,
    week_count: 0,
    rows: [],
    awards: [],
  };
  if (!target) return empty;

  if (Number(target.public_stats_enabled) !== 1) return { ...empty, mode: 'locked' };

  const matches = await getMatches(target.id);
  const seasonAwards = (seasonId: number) =>
    awards.filter((a) => Number(a.season_id) === seasonId).map(toApiAward);

  if (matches.length > 0) {
    const stats = await getLeaderboard(target.id);
    const weeks = new Set(
      matches
        .filter((m) => Number(m.is_counted) === 1 && matchStatus(m.played_at) === 'finished')
        .map((m) => mondayKey(m.played_at))
    );
    return {
      ...empty,
      mode: 'live',
      week_count: weeks.size,
      rows: stats.map(toStandingRow).sort((a, b) => b.points - a.points || b.goals - a.goals),
      awards: seasonAwards(target.id),
    };
  }

  // No individual matches: show the imported report of the season, or (only when no
  // season was chosen explicitly) the richest report, as the website does.
  let reportSeason: Season | null = null;
  let historical = await getHistoricalStats(target.id);
  if (historical.length > 0) {
    reportSeason = target;
  } else if (!requested) {
    reportSeason = await getSeasonWithMostHistory();
    historical = reportSeason ? await getHistoricalStats(reportSeason.id) : [];
  }
  if (!reportSeason || historical.length === 0) return empty;

  return {
    ...empty,
    mode: 'report',
    report_season: Number(reportSeason.id) === Number(target.id) ? null : toApiSeason(reportSeason),
    rows: historical.map(historicalToStandingRow),
    awards: seasonAwards(Number(reportSeason.id)),
  };
}

function mondayKey(playedAt: string): string {
  const [year, month, day] = playedAt.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export async function buildPlayers(): Promise<PlayersPayload> {
  const [active, players, awards] = await Promise.all([
    getActiveSeason(),
    getPlayers(),
    getAllAwardsWithSeason(),
  ]);
  const statsVisible = Number(active?.public_stats_enabled) === 1;

  let rows: ApiStandingRow[] = [];
  let seasonLabel = active?.name ?? '—';
  let awardsSeasonId = active ? Number(active.id) : null;

  if (active && statsVisible) {
    const matches = await getMatches(active.id);
    if (matches.length > 0) {
      rows = (await getLeaderboard(active.id)).map(toStandingRow);
    } else {
      const hs = await getSeasonWithMostHistory();
      if (hs) {
        seasonLabel = `${hs.name} • izveštaj`;
        awardsSeasonId = Number(hs.id);
        rows = (await getHistoricalStats(hs.id)).map(historicalToStandingRow);
      }
    }
  }

  const byId = new Map(rows.map((r) => [r.id, r]));
  const list = players.map((p) => {
    const base: ApiStandingRow = byId.get(Number(p.id)) ?? {
      id: Number(p.id),
      slug: p.slug,
      display_name: p.display_name,
      nickname: p.nickname,
      photo_url: p.photo_url,
      skill_total: Number(p.skill_total || 0),
      matches_played: 0,
      counted_matches: 0,
      counted_weeks: 0,
      attack_mvp_count: 0,
      defense_mvp_count: 0,
      goals: 0,
      assists: 0,
      own_goals: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      goals_per_match: 0,
      assists_per_match: 0,
      goals_plus_assists: 0,
      goals_plus_assists_per_match: 0,
      points_per_match: 0,
      mvp_score: 0,
    };
    return {
      ...base,
      photo_url: p.photo_url,
      position: p.position,
      is_active: Number(p.is_active) === 1,
    };
  });

  return {
    season_label: seasonLabel,
    stats_visible: statsVisible,
    players: list,
    awards: awardsSeasonId
      ? awards.filter((a) => Number(a.season_id) === awardsSeasonId).map(toApiAward)
      : [],
  };
}

export async function buildPlayer(slug: string): Promise<PlayerPayload | null> {
  const player = await getPlayerBySlug(slug);
  if (!player) return null;

  const [season, historical, allAwards] = await Promise.all([
    getActiveSeason(),
    getHistoricalForPlayer(player.id),
    getAllAwardsWithSeason(),
  ]);
  const statsVisible = Number(season?.public_stats_enabled) === 1;

  const [leaderboard, history] =
    season && statsVisible
      ? await Promise.all([getLeaderboard(season.id), getPlayerMatchHistory(player.id, season.id)])
      : [[] as PlayerSeasonStats[], [] as Awaited<ReturnType<typeof getPlayerMatchHistory>>];

  const ownStats = leaderboard.find((s) => s.player_id === Number(player.id)) ?? null;
  const stats = ownStats ? toStandingRow(ownStats) : null;
  const hasCurrent = history.length > 0;
  const latestReport = statsVisible && !hasCurrent ? historical[0] ?? null : null;

  const headline =
    stats && hasCurrent
      ? { label: season?.name ?? '', matches: stats.matches_played, goals: stats.goals, assists: stats.assists, points: stats.points }
      : latestReport
        ? {
            label: `${latestReport.season_name} • izveštaj`,
            matches: Number(latestReport.matches_played) || 0,
            goals: Number(latestReport.goals) || 0,
            assists: Number(latestReport.assists) || 0,
            points: Number(latestReport.points) || 0,
          }
        : null;

  return {
    player: {
      id: Number(player.id),
      slug: player.slug,
      display_name: player.display_name,
      nickname: player.nickname,
      photo_url: player.photo_url,
      first_name: player.first_name,
      last_name: player.last_name,
      position: player.position,
      is_active: Number(player.is_active) === 1,
      skill_total: Number(player.skill_total || 0),
      has_skills: hasAnyPlayerSkill(player),
      skills: PLAYER_SKILL_FIELDS.map((key) => ({
        key,
        label: PLAYER_SKILL_LABELS[key],
        value: player[key] == null ? null : Number(player[key]),
      })),
    },
    season: season ? toApiSeason(season) : null,
    stats_visible: statsVisible,
    stats: hasCurrent ? stats : null,
    headline,
    awards: allAwards.filter((a) => Number(a.player_id) === Number(player.id)).map(toApiAward),
    history: history.map((h) => {
      const isWhite = h.team === 'white';
      const won = (isWhite && h.result_type === 'white_win') || (!isWhite && h.result_type === 'colored_win');
      const draw = h.result_type === 'draw';
      const counted = Number(h.is_counted) === 1;
      return {
        match_id: Number(h.match_id),
        match_number: String(h.match_number),
        played_at: h.played_at,
        starts_at: belgradeLocalToIso(h.played_at),
        team: h.team,
        white_score: Number(h.white_score),
        colored_score: Number(h.colored_score),
        result_type: h.result_type,
        is_counted: counted,
        goals: Number(h.goals || 0),
        assists: Number(h.assists || 0),
        own_goals: Number(h.own_goals || 0),
        rating: h.rating == null ? null : Number(h.rating),
        outcome: won ? 'win' : draw ? 'draw' : 'loss',
        points: counted ? (won ? 3 : draw ? 1 : 0) : 0,
      };
    }),
    seasons_history: historical.map((h) => ({
      season_id: Number(h.season_id),
      season_name: h.season_name,
      matches_played: Number(h.matches_played) || 0,
      goals: Number(h.goals) || 0,
      assists: Number(h.assists) || 0,
      wins: Number(h.wins) || 0,
      draws: Number(h.draws) || 0,
      losses: Number(h.losses) || 0,
      own_goals: Number(h.own_goals) || 0,
      points: Number(h.points) || 0,
      goals_per_match: round(Number(h.goals_per_match)),
      assists_per_match: round(Number(h.assists_per_match)),
      points_per_match: round(Number(h.points_per_match)),
    })),
  };
}

export async function buildMatches(requestedSeasonId: number | null): Promise<MatchesPayload> {
  const [seasons, active] = await Promise.all([getSeasons(), getActiveSeason()]);
  const requested = requestedSeasonId ? seasons.find((s) => Number(s.id) === requestedSeasonId) : null;
  const target = requested ?? active;
  if (!target) return { seasons: seasons.map(toApiSeason), season: null, matches: [], has_report: false };

  const [matches, historical] = await Promise.all([getMatches(target.id), getHistoricalStats(target.id)]);
  return {
    seasons: seasons.map(toApiSeason),
    season: toApiSeason(target),
    matches: matches.map(toApiMatch),
    has_report: matches.length === 0 && historical.length > 0,
  };
}

export async function buildMatch(id: number): Promise<MatchPayload | null> {
  const match = await getMatchById(id);
  if (!match) return null;
  const [players, lineupPlayers] = await Promise.all([getMatchPlayers(match.id), getMatchLineupPlayers(match.id)]);
  const base = toApiMatch(match);
  return {
    match: {
      ...base,
      notes: match.notes,
      // The report is published once the match is over, as on the website.
      report: base.status === 'finished' ? match.report : null,
      reporter_name: base.status === 'finished' ? match.reporter_name : null,
    },
    players: players.map(toApiMatchPlayer),
    lineup: buildLineup(lineupPlayers.map(toApiMatchPlayer)),
  };
}

export async function buildGallery(): Promise<GalleryPayload> {
  const images = await getGalleryImages();
  return {
    images: images.map((img) => ({
      id: Number(img.id),
      url: img.image_url,
      title: img.title,
      created_at: img.created_at,
    })),
  };
}
