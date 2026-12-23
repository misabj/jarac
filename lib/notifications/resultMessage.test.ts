import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildResultMessage } from './resultMessage';
import type { ApiMatchPlayer } from '../mobile/types';

let seq = 0;
function p(name: string, team: 'white' | 'colored', extra: Partial<ApiMatchPlayer> = {}): ApiMatchPlayer {
  seq++;
  return {
    entry_id: seq,
    id: seq,
    player_id: seq,
    slug: `p${seq}`,
    display_name: `${name} Prezime`,
    nickname: name,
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
    lineup_position: null,
    ...extra,
  };
}

const match = { id: 331, match_number: '17a', white_score: 5, colored_score: 4 };

test('title has the number and score, body lists scorers per team, most goals first', () => {
  const msg = buildResultMessage(
    match,
    [
      p('WH', 'white', { goals: 2 }),
      p('Vlačina', 'white', { goals: 3 }),
      p('Đef', 'white'),
      p('Dili', 'colored', { goals: 1 }),
      p('Buda', 'colored', { goals: 1 }),
      p('Panta', 'colored', { goals: 2 }),
    ],
    { isUpdate: false }
  );
  assert.equal(msg.title, '⚽ Fudbal br. 17a: Beli 5:4 Šareni');
  assert.equal(msg.body, 'Beli: Vlačina 3, WH 2\nŠareni: Panta 2, Buda, Dili');
  assert.equal(msg.matchId, 331);
});

test('own goals count for the other team and are marked (ag)', () => {
  const msg = buildResultMessage(
    { ...match, white_score: 1, colored_score: 0 },
    [p('Ogi', 'colored', { own_goals: 1 })],
    { isUpdate: false }
  );
  assert.equal(msg.body, 'Beli: Ogi (ag)');
});

test('MVPs are added when set; a correction gets its own title', () => {
  const msg = buildResultMessage(
    { ...match, white_score: 1, colored_score: 0 },
    [p('Vlačina', 'white', { goals: 1, is_attacking_mvp: true }), p('Šomi', 'colored', { is_defensive_mvp: true })],
    { isUpdate: true }
  );
  assert.equal(msg.title, '🔁 Ispravka: Fudbal br. 17a: Beli 1:0 Šareni');
  assert.equal(msg.body, 'Beli: Vlačina\nMVP napada: Vlačina · MVP odbrane: Šomi');
});

test('no goals at all', () => {
  const msg = buildResultMessage({ ...match, white_score: 0, colored_score: 0 }, [p('A', 'white')], { isUpdate: false });
  assert.equal(msg.title, '⚽ Fudbal br. 17a: Beli 0:0 Šareni');
  assert.equal(msg.body, 'Bez golova.');
});
