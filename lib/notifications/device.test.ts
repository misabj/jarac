import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDeviceBody, MAX_DEVICE_BODY_BYTES } from './device';

const TOKEN = 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]';

test('accepts a valid body', () => {
  const r = parseDeviceBody(JSON.stringify({ token: TOKEN, platform: 'android', app_version: '1.0.0', enabled: true }));
  assert.deepEqual(r, { ok: true, value: { token: TOKEN, platform: 'android', appVersion: '1.0.0', enabled: true } });
});

test('accepts the ExpoPushToken form and a missing version', () => {
  const r = parseDeviceBody(JSON.stringify({ token: 'ExpoPushToken[abcDEF_123-xyz]', platform: 'ios', enabled: false }));
  assert.ok(r.ok);
  assert.equal(r.value.appVersion, null);
  assert.equal(r.value.enabled, false);
});

test('trims the version to 20 characters', () => {
  const r = parseDeviceBody(JSON.stringify({ token: TOKEN, platform: 'android', app_version: '1'.repeat(40), enabled: true }));
  assert.ok(r.ok);
  assert.equal(r.value.appVersion, '1'.repeat(20));
});

test('rejects bad input', () => {
  const bad = [
    'not json',
    'null',
    '[]',
    JSON.stringify({ token: 'abc', platform: 'android', enabled: true }),
    JSON.stringify({ token: 'ExponentPushToken[short]', platform: 'android', enabled: true }),
    JSON.stringify({ token: `${TOKEN} OR 1=1`, platform: 'android', enabled: true }),
    JSON.stringify({ token: TOKEN, platform: 'web', enabled: true }),
    JSON.stringify({ token: TOKEN, platform: 'android', enabled: 'yes' }),
    JSON.stringify({ token: TOKEN, platform: 'android' }),
    JSON.stringify({ token: TOKEN, platform: 'android', enabled: true, pad: 'x'.repeat(MAX_DEVICE_BODY_BYTES) }),
  ];
  for (const raw of bad) {
    assert.equal(parseDeviceBody(raw).ok, false, raw.slice(0, 60));
  }
});
