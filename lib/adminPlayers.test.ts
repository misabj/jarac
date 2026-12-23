import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectImageType, validatePlayerFields } from './adminPlayers';

test('detectImageType recognises JPEG, PNG and WebP by magic bytes', () => {
  assert.equal(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'jpg');
  assert.equal(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), 'png');
  assert.equal(detectImageType(new Uint8Array(Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 ', 'latin1'))), 'webp');
  assert.equal(detectImageType(new Uint8Array(Buffer.from('hello world, not an image'))), null);
  assert.equal(detectImageType(new Uint8Array([0xff, 0xd8])), null);
});

test('patch: rejects empty, unknown keys and blank required names', () => {
  assert.equal(validatePlayerFields({}, 'patch').ok, false);
  assert.equal(validatePlayerFields({ foo: 1 }, 'patch').ok, false);
  assert.equal(validatePlayerFields(null, 'patch').ok, false);
  assert.equal(validatePlayerFields({ first_name: '  ' }, 'patch').ok, false);
  assert.equal(validatePlayerFields({ display_name: '' }, 'patch').ok, false);
  assert.equal(validatePlayerFields({ is_active: 'yes' }, 'patch').ok, false);
});

test('patch: trims, collapses spaces and turns blank optional fields into null', () => {
  const r = validatePlayerFields({ first_name: ' Miloš  ', nickname: '  ', position: '', is_active: false }, 'patch');
  assert.deepEqual(r, { ok: true, value: { first_name: 'Miloš', nickname: null, position: null, is_active: false } });
  const d = validatePlayerFields({ display_name: 'Nikolić   Miloš' }, 'patch');
  assert.deepEqual(d, { ok: true, value: { display_name: 'Nikolić Miloš' } });
});

test('length limits', () => {
  assert.equal(validatePlayerFields({ first_name: 'a'.repeat(101) }, 'patch').ok, false);
  assert.equal(validatePlayerFields({ display_name: 'a'.repeat(151) }, 'patch').ok, false);
  assert.equal(validatePlayerFields({ nickname: 'a'.repeat(101) }, 'patch').ok, false);
  assert.equal(validatePlayerFields({ position: 'a'.repeat(21) }, 'patch').ok, false);
});

test('create: needs first + last name, or the legacy display_name', () => {
  assert.equal(validatePlayerFields({ first_name: 'Miloš', last_name: 'Nikolić' }, 'create').ok, true);
  assert.equal(validatePlayerFields({ display_name: 'Nikolić Miloš' }, 'create').ok, true);
  assert.equal(validatePlayerFields({ first_name: 'Miloš' }, 'create').ok, false);
  assert.equal(validatePlayerFields({ nickname: 'Šomi' }, 'create').ok, false);
  assert.equal(validatePlayerFields({ display_name: 'X' }, 'create').ok, false);
});
