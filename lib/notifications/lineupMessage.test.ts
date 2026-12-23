import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLineup } from '../mobile/lineup';
import type { ApiMatchPlayer } from '../mobile/types';
import type { Team } from '../types';
import { buildLineupMessage, dayTitle, slotLabel, type LineupSlot } from './lineupMessage';

let nextId = 1;
const POSITIONS = ['goalkeeper', 'defense_top', 'defense_bottom', 'attack_top', 'attack_bottom'];

function player(name: string, team: Team, position: string | null, nickname: string | null = null): ApiMatchPlayer {
  const id = nextId++;
  return {
    entry_id: id,
    id,
    player_id: id,
    slug: `p-${id}`,
    display_name: name,
    nickname,
    photo_url: null,
    team,
    goals: 0,
    assists: 0,
    own_goals: 0,
    rating: null,
    is_mvp: false,
    is_attacking_mvp: false,
    is_defensive_mvp: false,
    comment: null,
    lineup_position: position,
  };
}

/** Names in order; the first five take starter positions, the rest are reserves. */
function team(names: string[], side: Team): ApiMatchPlayer[] {
  return names.map((n, i) => player(n, side, i < 5 ? POSITIONS[i] : 'reserve'));
}

function slot(matchId: number, playedAt: string, white: string[], colored: string[]): LineupSlot {
  return { matchId, playedAt, lineup: buildLineup([...team(white, 'white'), ...team(colored, 'colored')]) };
}

const S17 = slot(
  41,
  '2026-12-23 17:00:00',
  ['Vlačina', 'Radosavljević I.', 'Rajko', 'Spaskovski', 'Filips', 'Panta'],
  ['Gandra', 'Vatrogasac', 'Šomi', 'Ajde', 'Miloš J.', 'Duca']
);
const S18 = slot(
  42,
  '2026-12-23 18:00:00',
  ['WH', 'Ogi', 'Đef', 'Moša', 'Zoki P.'],
  ['Dili', 'Zoki M.', 'Obren (BOB)', 'Draško', 'Nedim']
);

test('two termins give four lines, ordered by time', () => {
  const msg = buildLineupMessage([S18, S17], { isUpdate: false });
  assert.ok(msg);
  assert.equal(msg.title, '⚽ Postave za sredu, 23.12.');
  assert.equal(
    msg.body,
    [
      '17h • BELI: Vlačina, Radosavljević I., Rajko, Spaskovski, Filips, Panta (r)',
      '17h • ŠARENI: Gandra, Vatrogasac, Šomi, Ajde, Miloš J., Duca (r)',
      '18h • BELI: WH, Ogi, Đef, Moša, Zoki P.',
      '18h • ŠARENI: Dili, Zoki M., Obren (BOB), Draško, Nedim',
    ].join('\n')
  );
  assert.deepEqual(msg.matchIds, [41, 42]);
  assert.equal(msg.firstMatchId, 41);
  assert.equal(msg.date, '2026-12-23');
});

test('a single 18h termin gives two lines', () => {
  const msg = buildLineupMessage([S18], { isUpdate: false });
  assert.ok(msg);
  assert.equal(msg.body.split('\n').length, 2);
  assert.ok(msg.body.startsWith('18h • BELI: WH'));
  assert.equal(msg.firstMatchId, 42);
});

test('nickname is preferred over the full name', () => {
  const lineup = buildLineup([
    player('Miloš Nikolić', 'white', 'goalkeeper', 'Šomi'),
    player('Petar Petrović', 'colored', 'goalkeeper'),
  ]);
  const msg = buildLineupMessage([{ matchId: 1, playedAt: '2026-12-24 18:00:00', lineup }], { isUpdate: false });
  assert.ok(msg);
  assert.equal(msg.body, '18h • BELI: Šomi\n18h • ŠARENI: Petar Petrović');
});

test('a team without players is left out', () => {
  const lineup = buildLineup([player('WH', 'white', 'goalkeeper')]);
  const msg = buildLineupMessage([{ matchId: 1, playedAt: '2026-12-24 18:00:00', lineup }], { isUpdate: false });
  assert.ok(msg);
  assert.equal(msg.body, '18h • BELI: WH');
});

test('termins without any lineup are skipped, all empty gives null', () => {
  const empty: LineupSlot = { matchId: 9, playedAt: '2026-12-23 17:00:00', lineup: buildLineup([]) };
  const msg = buildLineupMessage([empty, S18], { isUpdate: false });
  assert.ok(msg);
  assert.deepEqual(msg.matchIds, [42]);
  assert.equal(buildLineupMessage([empty], { isUpdate: false }), null);
  assert.equal(buildLineupMessage([], { isUpdate: false }), null);
});

test('resend uses the update title', () => {
  const msg = buildLineupMessage([S17, S18], { isUpdate: true });
  assert.ok(msg);
  assert.equal(msg.title, '🔁 Izmena postava za sredu, 23.12.');
});

test('slot labels', () => {
  assert.equal(slotLabel('2026-12-23 17:00:00'), '17h');
  assert.equal(slotLabel('2026-12-23 18:30:00'), '18:30h');
  assert.equal(slotLabel('2026-12-23 09:00:00'), '9h');
});

test('day titles use the accusative form', () => {
  assert.equal(dayTitle('2026-12-21'), 'ponedeljak, 21.12.');
  assert.equal(dayTitle('2026-12-22'), 'utorak, 22.12.');
  assert.equal(dayTitle('2026-12-23'), 'sredu, 23.12.');
  assert.equal(dayTitle('2026-12-24'), 'četvrtak, 24.12.');
  assert.equal(dayTitle('2026-12-25'), 'petak, 25.12.');
  assert.equal(dayTitle('2026-12-26'), 'subotu, 26.12.');
  assert.equal(dayTitle('2026-12-27'), 'nedelju, 27.12.');
  assert.equal(dayTitle('2027-01-04'), 'ponedeljak, 4.1.');
});
