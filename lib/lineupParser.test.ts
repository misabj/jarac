import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchPlayer, normalizeName, parseLineupText, type PlayerLite } from './lineupParser';

const VIBER = `17h
BELI
Vlačina
Radosavljević I.
Rajko
Spaskovski
Filips
Panta

ŠARENI
Gandra
Vatrogasac
Šomi
Ajde
Miloš J.
Duca

18h
BELI
WH
Ogi
Đef
Moša
Zoki P.

ŠARENI
Dili
Zoki M.
Obren (BOB)
Draško
Nedim
`;

test('parses the Viber message into termini, teams and reserves', () => {
  const r = parseLineupText(VIBER);
  assert.equal(r.termini.length, 2);
  const [t17, t18] = r.termini;
  assert.equal(t17.time, '17:00');
  assert.equal(t18.time, '18:00');
  assert.deepEqual(
    t17.white.map((x) => x.raw),
    ['Vlačina', 'Radosavljević I.', 'Rajko', 'Spaskovski', 'Filips', 'Panta']
  );
  assert.deepEqual(t17.white.map((x) => x.reserve), [false, false, false, false, false, true]);
  assert.equal(t17.colored[5].raw, 'Duca');
  assert.equal(t17.colored[5].reserve, true);
  assert.equal(t18.white.length, 5);
  assert.ok(t18.white.every((x) => !x.reserve));
  assert.equal(t18.colored[2].raw, 'Obren (BOB)');
  assert.deepEqual(r.warnings, []);
});

test('handles CRLF, bullets, numbering, inline lists and time variants', () => {
  const text = 'u 17:00h\r\nBeli tim:\r\n1. Vlačina\r\n- Rajko  \r\n• Filips\r\nSareni: Gandra, Duca , Šomi\r\n\r\n18.00\r\nBELI: WH, Ogi\r\nŠARENI TIM\r\nDili 🔥\r\n';
  const r = parseLineupText(text);
  assert.equal(r.termini.length, 2);
  assert.equal(r.termini[0].time, '17:00');
  assert.deepEqual(r.termini[0].white.map((x) => x.raw), ['Vlačina', 'Rajko', 'Filips']);
  assert.deepEqual(r.termini[0].colored.map((x) => x.raw), ['Gandra', 'Duca', 'Šomi']);
  assert.equal(r.termini[1].time, '18:00');
  assert.deepEqual(r.termini[1].white.map((x) => x.raw), ['WH', 'Ogi']);
  assert.deepEqual(r.termini[1].colored.map((x) => x.raw), ['Dili']);
});

test('a message without a time header gives one termin with time null', () => {
  const r = parseLineupText('BELI\nA\nB\nŠARENI\nC\n');
  assert.equal(r.termini.length, 1);
  assert.equal(r.termini[0].time, null);
  assert.deepEqual(r.termini[0].white.map((x) => x.raw), ['A', 'B']);
});

test('names before any team header are reported, not guessed', () => {
  const r = parseLineupText('Ekipe za danas:\n17h\nBELI\nA\n');
  assert.equal(r.termini[0].white.length, 1);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /Ekipe za danas/);
});

test('empty text gives no termini', () => {
  assert.deepEqual(parseLineupText('  \n\n').termini, []);
});

test('normalizeName', () => {
  assert.equal(normalizeName('Radosavljević I.'), 'radosavljevic i');
  assert.equal(normalizeName('Miloš.J'), 'milos j');
  assert.equal(normalizeName('Đef'), 'djef');
  assert.equal(normalizeName('  Zoki   TX🍟 '), 'zoki tx');
  assert.equal(normalizeName('Obren (BOB)'), 'obren bob');
});

const PLAYERS: PlayerLite[] = [
  { id: 1, display_name: 'Radosavljević Igor', nickname: 'Šika', is_active: true },
  { id: 2, display_name: 'Radosavljević Nikola', nickname: 'Mali', is_active: true },
  { id: 3, display_name: 'Radosavljević Pavle', nickname: 'Pavle R.', is_active: true },
  { id: 4, display_name: 'Miloš.J', nickname: 'Miloš.J', is_active: true },
  { id: 5, display_name: 'Grkinić Miljan', nickname: 'Obren', is_active: true },
  { id: 6, display_name: 'Milošević Zoran', nickname: 'Zoki M.', is_active: true },
  { id: 7, display_name: 'Panić Zoran', nickname: 'Zoki TX🍟', is_active: true },
  { id: 8, display_name: 'Đorđević Stefan', nickname: 'Đef', is_active: true },
  { id: 9, display_name: 'Petrović Marko', nickname: 'Vlačina', is_active: false },
  { id: 10, display_name: 'Vlačić Marko', nickname: 'Vlačina', is_active: true },
  { id: 11, display_name: 'Ilić Ivan', nickname: null, is_active: true },
  { id: 12, display_name: 'Ilić Igor', nickname: null, is_active: true },
];

test('matches by nickname or full name, ignoring diacritics and punctuation', () => {
  assert.deepEqual(matchPlayer('Šika', PLAYERS), { playerId: 1, candidates: [1] });
  assert.equal(matchPlayer('sika', PLAYERS).playerId, 1);
  assert.equal(matchPlayer('Miloš J.', PLAYERS).playerId, 4);
  assert.equal(matchPlayer('Djef', PLAYERS).playerId, 8);
  assert.equal(matchPlayer('Zoki M.', PLAYERS).playerId, 6);
  assert.equal(matchPlayer('Grkinić Miljan', PLAYERS).playerId, 5);
});

test('matches without the part in parentheses and without emoji', () => {
  assert.equal(matchPlayer('Obren (BOB)', PLAYERS).playerId, 5);
  assert.equal(matchPlayer('Zoki TX', PLAYERS).playerId, 7);
});

test('matches word + initial', () => {
  assert.equal(matchPlayer('Radosavljević I.', PLAYERS).playerId, 1);
  assert.equal(matchPlayer('Radosavljević N.', PLAYERS).playerId, 2);
});

test('active player wins a tie with an inactive one', () => {
  assert.equal(matchPlayer('Vlačina', PLAYERS).playerId, 10);
});

test('ambiguous or unknown names stay unresolved with candidates', () => {
  const amb = matchPlayer('Ilić I.', PLAYERS);
  assert.equal(amb.playerId, null);
  assert.deepEqual(amb.candidates.sort(), [11, 12]);
  assert.deepEqual(matchPlayer('Nepoznati', PLAYERS), { playerId: null, candidates: [] });
});

test('similar spelling is offered as a candidate, never auto-picked', () => {
  const players: PlayerLite[] = [{ id: 1, display_name: 'Petrović Miša', nickname: 'Miša Philips', is_active: true }];
  assert.deepEqual(matchPlayer('Filips', players), { playerId: null, candidates: [1] });
});

test("word + initial combines nickname and surname: Zoki P. = Zoki TX (Panić)", () => {
  assert.equal(matchPlayer("Zoki P.", PLAYERS).playerId, 7);
});

test("learned aliases win over everything", () => {
  const aliases = new Map([["mosa", 5]]);
  assert.equal(matchPlayer("Moša", PLAYERS, aliases).playerId, 5);
  assert.equal(matchPlayer("Moša", PLAYERS).playerId, null);
  // an alias pointing to a deleted player is ignored
  assert.equal(matchPlayer("Moša", PLAYERS, new Map([["mosa", 999]])).playerId, null);
});

test('normalizeName treats Ð/ð (eth, often typed instead of Đ) like Đ', () => {
  assert.equal(normalizeName('Ðef'), 'djef');
  assert.equal(normalizeName('Đef'), 'djef');
});
