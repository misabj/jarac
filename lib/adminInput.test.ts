import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStatBody, parsePlayerPatch } from './adminInput';

test('stat body', () => {
  assert.deepEqual(parseStatBody({ entry_id: 12, field: 'goals', delta: 1 }), {
    ok: true,
    value: { entryId: 12, field: 'goals', delta: 1 },
  });
  assert.equal(parseStatBody({ entry_id: 12, field: 'own_goals', delta: -1 }).ok, true);
  for (const bad of [
    null,
    [],
    { entry_id: 12, field: 'rating', delta: 1 },
    { entry_id: 12, field: 'goals; DROP', delta: 1 },
    { entry_id: 12, field: 'goals', delta: 2 },
    { entry_id: 12, field: 'goals', delta: 0 },
    { entry_id: 0, field: 'goals', delta: 1 },
    { entry_id: '12', field: 'goals', delta: 1 },
    { entry_id: 1.5, field: 'goals', delta: 1 },
  ]) {
    assert.equal(parseStatBody(bad).ok, false, JSON.stringify(bad));
  }
});

test('player patch', () => {
  assert.deepEqual(parsePlayerPatch({ rating: 7.5 }), { ok: true, value: { rating: 7.5 } });
  assert.deepEqual(parsePlayerPatch({ rating: null }), { ok: true, value: { rating: null } });
  assert.deepEqual(parsePlayerPatch({ is_attacking_mvp: true, is_defensive_mvp: false }), {
    ok: true,
    value: { is_attacking_mvp: true, is_defensive_mvp: false },
  });
  assert.deepEqual(parsePlayerPatch({ rating: 10 }), { ok: true, value: { rating: 10 } });
  assert.deepEqual(parsePlayerPatch({ rating: 0 }), { ok: true, value: { rating: 0 } });
  for (const bad of [{}, null, { rating: 7.55 }, { rating: 11 }, { rating: -1 }, { rating: '7' }, { is_attacking_mvp: 1 }, { team: 'white' }]) {
    assert.equal(parsePlayerPatch(bad).ok, false, JSON.stringify(bad));
  }
});
