import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newToken, sha256Hex, passwordMatches, LoginRateLimiter } from './adminSession';

test('tokens are 43-char base64url and unique', () => {
  const a = newToken();
  const b = newToken();
  assert.match(a, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a, b);
});

test('sha256Hex', () => {
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('passwordMatches', () => {
  assert.equal(passwordMatches('tajna', 'tajna'), true);
  assert.equal(passwordMatches('tajna', 'Tajna'), false);
  assert.equal(passwordMatches('', ''), false);
  assert.equal(passwordMatches('x', ''), false);
});

test('rate limiter blocks after 5 failures within 15 minutes', () => {
  const rl = new LoginRateLimiter();
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) rl.fail('1.1.1.1', t0 + i);
  assert.equal(rl.isBlocked('1.1.1.1', t0 + 10), false);
  rl.fail('1.1.1.1', t0 + 20);
  assert.equal(rl.isBlocked('1.1.1.1', t0 + 30), true);
  assert.equal(rl.isBlocked('2.2.2.2', t0 + 30), false);
  assert.equal(rl.isBlocked('1.1.1.1', t0 + 15 * 60_000 + 30), false);
});

test('rate limiter reset clears failures', () => {
  const rl = new LoginRateLimiter();
  for (let i = 0; i < 5; i++) rl.fail('ip', i);
  rl.reset('ip');
  assert.equal(rl.isBlocked('ip', 10), false);
});
