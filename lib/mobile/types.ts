/**
 * Contract of the public, read-only mobile API (/api/v1/*).
 *
 * The Jarac mobile app (separate Expo project) keeps a copy of these types in
 * `src/lib/types.ts`. Change both together; add fields rather than renaming them,
 * so older app versions keep working.
 */

import type { Team, ResultType } from '../types';

export type MatchStatus = 'upcoming' | 'live' | 'finished';
export type StandingsMode = 'live' | 'report' | 'locked' | 'empty';
export type AwardType =
  | 'match_mvp'
  | 'season_mvp'
  | 'top_scorer'
  | 'top_assistant'
  | 'top_own_goals'
  | 'fair_play'
  | 'special';

export interface ApiSeason {
  id: number;
  name: string;
  is_active: boolean;
  stats_visible: boolean;
  /** true for "Letnja razvojna liga" seasons, whose labels differ slightly. */
  is_summer_league: boolean;
}

export interface ApiPlayerRef {
  id: number;
  slug: string;
  display_name: string;
  nickname: string | null;
  /** Path on the website (e.g. /images/players/x.jpg) or absolute URL; null when missing. */
  photo_url: string | null;
}

export interface ApiAward {
  id: number;
  type: AwardType;
  title: string;
  description: string | null;
  season_id: number;
  season_name: string;
  player_id: number;
}

export interface ApiMatch {
  id: number;
  season_id: number;
  match_number: string;
  /** Local Belgrade time as stored in the database: 'YYYY-MM-DD HH:MM:SS'. */
  played_at: string;
  /** The same moment as an ISO-8601 UTC timestamp, safe to parse on any device. */
  starts_at: string;
  venue: string;
  selector_name: string | null;
  white_score: number;
  colored_score: number;
  result_type: ResultType;
  is_counted: boolean;
  status: MatchStatus;
  /** Only set when the match is finished. */
  winner: Team | 'draw' | null;
}

export interface ApiMatchPlayer extends ApiPlayerRef {
  /** match_players.id */
  entry_id: number;
  player_id: number;
  team: Team;
  goals: number;
  assists: number;
  own_goals: number;
  rating: number | null;
  is_mvp: boolean;
  is_attacking_mvp: boolean;
  is_defensive_mvp: boolean;
  comment: string | null;
  lineup_position: string | null;
}

export interface ApiTeamLineup {
  /** Up to 5 players, ordered: goalkeeper, defense top, defense bottom, attack top, attack bottom. */
  starters: ApiMatchPlayer[];
  reserves: ApiMatchPlayer[];
}

export interface ApiLineup {
  white: ApiTeamLineup;
  colored: ApiTeamLineup;
  has_lineups: boolean;
}

export interface ApiLeader extends ApiPlayerRef {
  value: number;
}

export interface ApiStandingRow extends ApiPlayerRef {
  skill_total: number;
  matches_played: number;
  counted_matches: number;
  counted_weeks: number;
  attack_mvp_count: number;
  defense_mvp_count: number;
  goals: number;
  assists: number;
  own_goals: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  goals_per_match: number;
  assists_per_match: number;
  goals_plus_assists: number;
  goals_plus_assists_per_match: number;
  points_per_match: number;
  mvp_score: number;
}

// ---------------------------------------------------------------------------
// Endpoint payloads
// ---------------------------------------------------------------------------

export interface MetaPayload {
  api_version: number;
  /** App versions below this should ask the user to update from the store. */
  min_app_version: string;
  server_time: string;
  site_url: string;
}

export interface HomePayload {
  season: ApiSeason | null;
  stats_visible: boolean;
  matches_played: number;
  players_count: number | null;
  goals_count: number | null;
  /** Kick-off times (ISO) of the next few matches, for the countdown. */
  next_kickoffs: string[];
  upcoming: { match: ApiMatch; lineup: ApiLineup } | null;
  latest: { match: ApiMatch; players: ApiMatchPlayer[] } | null;
  leaders: {
    scorers: ApiLeader[];
    assists: ApiLeader[];
    mvp: ApiLeader[];
    presence: ApiLeader[];
    points: ApiLeader[];
  } | null;
}

export interface StandingsPayload {
  seasons: ApiSeason[];
  season: ApiSeason | null;
  /** live = computed from matches, report = imported season report, locked = hidden until mid-season. */
  mode: StandingsMode;
  /** Set in report mode when the report belongs to another season than requested. */
  report_season: ApiSeason | null;
  week_count: number;
  rows: ApiStandingRow[];
  awards: ApiAward[];
}

export interface PlayersPayload {
  season_label: string;
  stats_visible: boolean;
  players: Array<ApiStandingRow & { position: string | null; is_active: boolean }>;
  awards: ApiAward[];
}

export interface PlayerSkill {
  key: string;
  label: string;
  value: number | null;
}

export interface PlayerPayload {
  player: ApiPlayerRef & {
    first_name: string;
    last_name: string;
    position: string | null;
    is_active: boolean;
    skill_total: number;
    skills: PlayerSkill[];
    has_skills: boolean;
  };
  season: ApiSeason | null;
  stats_visible: boolean;
  /** Current season stats (null when locked or no matches yet). */
  stats: ApiStandingRow | null;
  /** Season headline numbers, from current stats or the latest season report. */
  headline: { label: string; matches: number; goals: number; assists: number; points: number } | null;
  awards: ApiAward[];
  history: Array<{
    match_id: number;
    match_number: string;
    played_at: string;
    starts_at: string;
    team: Team;
    white_score: number;
    colored_score: number;
    result_type: ResultType;
    is_counted: boolean;
    goals: number;
    assists: number;
    own_goals: number;
    rating: number | null;
    outcome: 'win' | 'draw' | 'loss';
    points: number;
  }>;
  seasons_history: Array<{
    season_id: number;
    season_name: string;
    matches_played: number;
    goals: number;
    assists: number;
    wins: number;
    draws: number;
    losses: number;
    own_goals: number;
    points: number;
    goals_per_match: number;
    assists_per_match: number;
    points_per_match: number;
  }>;
}

export interface MatchesPayload {
  seasons: ApiSeason[];
  season: ApiSeason | null;
  matches: ApiMatch[];
  /** The season has an imported report but no individual matches. */
  has_report: boolean;
}

export interface MatchPayload {
  match: ApiMatch & {
    notes: string | null;
    report: string | null;
    reporter_name: string | null;
  };
  players: ApiMatchPlayer[];
  lineup: ApiLineup;
}

export interface GalleryPayload {
  images: Array<{ id: number; url: string; title: string | null; created_at: string }>;
}

// ---------------------------------------------------------------------------
// Admin API (/api/v1/admin/*, Authorization: Bearer <token>)
// ---------------------------------------------------------------------------

export interface AdminLoginPayload {
  token: string;
  /** 'YYYY-MM-DD HH:MM:SS' server time; sliding, extended on use. */
  expires_at: string;
}

export interface AdminMatchesPayload {
  /** Yesterday to tomorrow, oldest first (today's 17h and 18h). */
  current: ApiMatch[];
  /** Latest 10 not in `current`, newest first. */
  recent: ApiMatch[];
}

export interface AdminPlayer extends ApiPlayerRef {
  first_name: string;
  last_name: string;
  /** Free text, e.g. GK / DEF / MID / NAP. */
  position: string | null;
  is_active: boolean;
}

export interface AdminPlayersPayload {
  /** All players, active first, then by name. */
  players: AdminPlayer[];
}

export interface TerminDefaultsPayload {
  /** 'YYYY-MM-DD': today if it is Wednesday before 19h, otherwise the next Wednesday. */
  date: string;
  season: { id: number; name: string } | null;
  next_round: number;
  selector_name: string | null;
  venue: string;
}

export interface LineupParseName {
  raw: string;
  reserve: boolean;
  /** Set when the name matched exactly one player. */
  player_id: number | null;
  /** Player ids to offer when unresolved. */
  candidates: number[];
}

export interface LineupParsePayload {
  termini: Array<{ time: string | null; white: LineupParseName[]; colored: LineupParseName[] }>;
  warnings: string[];
}

export interface TerminCreatedPayload {
  match_ids: number[];
}

export interface LineupConflictPayload {
  error: string;
  /** Names of players with stats that the save would remove. */
  players: string[];
}

export interface NotifyPreviewPayload {
  date: string;
  title: string | null;
  body: string | null;
  device_count: number;
  /** 'YYYY-MM-DD HH:MM:SS' of the last lineup notification for that day. */
  last_sent_at: string | null;
}

export interface NotifyResultPayload {
  ok: boolean;
  message: string;
}

export interface ResultNotifyPreviewPayload {
  /** false before kick-off. */
  started: boolean;
  title: string;
  body: string;
  device_count: number;
  /** 'YYYY-MM-DD HH:MM:SS' of the last result notification for this match. */
  last_sent_at: string | null;
}
