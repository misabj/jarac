import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultTerminDate,
  nextRound,
  parseAliases,
  planLineupSync,
  terminNumbers,
  validateLineupBody,
  validateMatchPatch,
  validateTerminBody,
} from './terminRules';

// Belgrade is UTC+1 in December.
test('default date: today if Wednesday before 19h, otherwise next Wednesday', () => {
  assert.equal(defaultTerminDate(new Date('2026-12-23T10:00:00Z')), '2026-12-23'); // Wed 11:00
  assert.equal(defaultTerminDate(new Date('2026-12-23T17:59:00Z')), '2026-12-23'); // Wed 18:59
  assert.equal(defaultTerminDate(new Date('2026-12-23T18:00:00Z')), '2026-12-30'); // Wed 19:00
  assert.equal(defaultTerminDate(new Date('2026-12-24T10:00:00Z')), '2026-12-30'); // Thu
  assert.equal(defaultTerminDate(new Date('2026-12-29T22:30:00Z')), '2026-12-30'); // Tue 23:30
  assert.equal(defaultTerminDate(new Date('2026-12-31T10:00:00Z')), '2027-01-06'); // over new year
});

test('next round from existing match numbers', () => {
  assert.equal(nextRound(['16b', '16a', '15b', '6', 'Special Edition']), 17);
  assert.equal(nextRound([]), 1);
  assert.equal(nextRound(['Special Edition']), 1);
});

test('match numbers for one or two termini', () => {
  assert.deepEqual(terminNumbers(17, 2), ['17a', '17b']);
  assert.deepEqual(terminNumbers(17, 1), ['17']);
});

const T = (over: Record<string, unknown> = {}) => ({
  time: '17:00',
  match_number: '17a',
  white: [1, 2, 3, 4, 5],
  colored: [6, 7, 8, 9, 10],
  white_reserves: [11],
  colored_reserves: [],
  ...over,
});
const body = (over: Record<string, unknown> = {}) => ({
  date: '2026-12-30',
  season_id: 5,
  venue: 'KSC Jarac',
  selector_name: 'Mali',
  termini: [T(), T({ time: '18:00', match_number: '17b', white: [1, 12], colored: [13], white_reserves: [], colored_reserves: [] })],
  ...over,
});

test('valid termin body; a player may play in both termini', () => {
  const r = validateTerminBody(body());
  assert.ok(r.ok, r.ok ? '' : r.error);
  assert.equal(r.value.termini.length, 2);
  assert.equal(r.value.termini[0].played_at, '2026-12-30 17:00:00');
  assert.equal(r.value.selector_name, 'Mali');
});

test('invalid termin bodies', () => {
  const bad = [
    body({ date: '30.12.2026' }),
    body({ season_id: 0 }),
    body({ termini: [] }),
    body({ termini: [T(), T({ time: '18:00' }), T({ time: '19:00' })] }),
    body({ termini: [T({ time: '25:00' })] }),
    body({ termini: [T({ match_number: '' })] }),
    body({ termini: [T({ white: [1, 1] })] }),
    body({ termini: [T({ white: [1], colored: [1] })] }),
    body({ termini: [T({ white_reserves: [1] })] }),
    body({ termini: [T({ white: [1.5] })] }),
    body({ termini: [T(), T({ match_number: '17b' })] }), // same time twice
  ];
  for (const b of bad) assert.equal(validateTerminBody(b).ok, false, JSON.stringify(b).slice(0, 120));
});

test('lineup body', () => {
  const ok = validateLineupBody({ white: [1], colored: [2], white_reserves: [3], colored_reserves: [] });
  assert.ok(ok.ok);
  assert.equal(ok.ok && ok.value.confirm, false);
  assert.equal(validateLineupBody({ white: [1], colored: [1], white_reserves: [], colored_reserves: [] }).ok, false);
  assert.equal(validateLineupBody({ white: [1] }).ok, false);
});

test('lineup sync keeps existing entries, adds new and removes missing', () => {
  const plan = planLineupSync(
    [
      { entryId: 100, playerId: 1, team: 'white', reserve: false, hasStats: true },
      { entryId: 101, playerId: 2, team: 'white', reserve: false, hasStats: false },
      { entryId: 102, playerId: 3, team: 'colored', reserve: true, hasStats: false },
      { entryId: 103, playerId: 4, team: 'colored', reserve: false, hasStats: true },
    ],
    { white: [2], colored: [1], white_reserves: [], colored_reserves: [3, 5] }
  );
  assert.deepEqual(plan.update, [
    { entryId: 100, team: 'colored', reserve: false },
  ]);
  assert.deepEqual(plan.unchanged, [101, 102]);
  assert.deepEqual(plan.add, [{ playerId: 5, team: 'colored', reserve: true }]);
  assert.deepEqual(plan.remove, [{ entryId: 103, playerId: 4, hasStats: true }]);
});


test('match patch', () => {
  assert.deepEqual(validateMatchPatch({ played_at: '2026-12-30 18:00' }), { ok: true, value: { played_at: '2026-12-30 18:00:00' } });
  assert.deepEqual(validateMatchPatch({ selector_name: '', is_counted: false }), { ok: true, value: { selector_name: null, is_counted: false } });
  assert.deepEqual(validateMatchPatch({ match_number: ' 17b ' }), { ok: true, value: { match_number: '17b' } });
  for (const bad of [{}, { played_at: '30.12.2026 18:00' }, { played_at: '2026-12-30 25:00' }, { match_number: '' }, { venue: '' }, { is_counted: 'yes' }, { report: 'x' }]) {
    assert.equal(validateMatchPatch(bad).ok, false, JSON.stringify(bad));
  }
});

test('aliases list', () => {
  assert.deepEqual(parseAliases(undefined), []);
  assert.deepEqual(parseAliases([{ raw: 'Moša', player_id: 10 }, { raw: '', player_id: 1 }, { raw: 'x', player_id: 'a' }, 5]), [{ raw: 'Moša', player_id: 10 }]);
});

test('defaultTerminDate skips Wednesdays that already have matches', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  assert.equal(defaultTerminDate(now, new Set(['2026-12-23'])), '2026-12-30');
  assert.equal(defaultTerminDate(now, new Set(['2026-12-23', '2026-12-30'])), '2027-01-06');
  assert.equal(defaultTerminDate(now, new Set(['2026-12-24'])), '2026-12-23');
});
