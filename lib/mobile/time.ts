/**
 * Match times are stored as local Belgrade wall-clock strings ('YYYY-MM-DD HH:MM:SS').
 * The mobile app gets them as UTC ISO timestamps, computed here independently of the
 * server's own time zone.
 */

const TIME_ZONE = 'Europe/Belgrade';
export const MATCH_DURATION_MS = 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function offsetMinutes(at: number): number {
  const parts = formatter.formatToParts(new Date(at));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - at) / 60000);
}

/** Epoch milliseconds of a Belgrade local time string. */
export function belgradeLocalToEpoch(local: string): number {
  const [datePart, timePart = '00:00:00'] = local.trim().split(/[ T]/);
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh = 0, mm = 0, ss = 0] = timePart.split(':').map(Number);
  const wallAsUtc = Date.UTC(y, (m || 1) - 1, d || 1, hh, mm, ss);
  let epoch = wallAsUtc - offsetMinutes(wallAsUtc) * 60000;
  // Second pass corrects the guess around daylight-saving switches.
  const corrected = offsetMinutes(epoch);
  epoch = wallAsUtc - corrected * 60000;
  return epoch;
}

export function belgradeLocalToIso(local: string): string {
  const epoch = belgradeLocalToEpoch(local);
  return Number.isNaN(epoch) ? local : new Date(epoch).toISOString();
}

export function matchStatus(local: string, now = Date.now()): 'upcoming' | 'live' | 'finished' {
  const start = belgradeLocalToEpoch(local);
  if (Number.isNaN(start)) return 'finished';
  if (now < start) return 'upcoming';
  if (now < start + MATCH_DURATION_MS) return 'live';
  return 'finished';
}
