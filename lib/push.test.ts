import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { sendExpoPush, EXPO_PUSH_URL, type PushMessage } from './push';

function messages(count: number): PushMessage[] {
  return Array.from({ length: count }, (_, i) => ({
    to: `ExponentPushToken[token-${String(i).padStart(4, '0')}]`,
    title: 't',
    body: 'b',
    data: { type: 'lineups' },
    channelId: 'lineups',
    priority: 'high',
    sound: 'default',
  }));
}

interface Call {
  url: string;
  headers: Record<string, string>;
  body: PushMessage[];
}

function fakeFetch(respond: (body: PushMessage[]) => { status: number; json: unknown }) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as PushMessage[];
    calls.push({ url, headers: init.headers as Record<string, string>, body });
    const r = respond(body);
    return new Response(JSON.stringify(r.json), { status: r.status });
  }) as unknown as typeof fetch;
  return { calls, impl };
}

const okTickets = (body: PushMessage[]) => ({ status: 200, json: { data: body.map(() => ({ status: 'ok', id: 'x' })) } });

afterEach(() => {
  delete process.env.EXPO_ACCESS_TOKEN;
});

test('sends in chunks of 100', async () => {
  const { calls, impl } = fakeFetch(okTickets);
  const result = await sendExpoPush(messages(250), impl);
  assert.deepEqual(calls.map((c) => c.body.length), [100, 100, 50]);
  assert.equal(calls[0].url, EXPO_PUSH_URL);
  assert.deepEqual(result, { sent: 250, errors: 0, invalidTokens: [], failure: null });
});

test('DeviceNotRegistered tickets mark tokens invalid', async () => {
  const { impl } = fakeFetch((body) => ({
    status: 200,
    json: {
      data: body.map((_, i) =>
        i === 1
          ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }
          : i === 2
            ? { status: 'error', message: 'rate', details: { error: 'MessageRateExceeded' } }
            : { status: 'ok', id: 'x' }
      ),
    },
  }));
  const list = messages(3);
  const result = await sendExpoPush(list, impl);
  assert.equal(result.sent, 1);
  assert.equal(result.errors, 2);
  assert.deepEqual(result.invalidTokens, [list[1].to]);
});

test('a failed request counts the whole chunk as errors and disables nothing', async () => {
  let n = 0;
  const { impl } = fakeFetch((body) => (n++ === 0 ? { status: 500, json: { errors: [{ code: 'INTERNAL' }] } } : okTickets(body)));
  const result = await sendExpoPush(messages(150), impl);
  assert.equal(result.sent, 50);
  assert.equal(result.errors, 100);
  assert.deepEqual(result.invalidTokens, []);
  assert.ok(result.failure);
});

test('a thrown network error is reported, not raised', async () => {
  const impl = (async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;
  const result = await sendExpoPush(messages(2), impl);
  assert.equal(result.errors, 2);
  assert.match(result.failure ?? '', /offline/);
});

test('bearer token only when EXPO_ACCESS_TOKEN is set', async () => {
  const a = fakeFetch(okTickets);
  await sendExpoPush(messages(1), a.impl);
  assert.equal(a.calls[0].headers.Authorization, undefined);

  process.env.EXPO_ACCESS_TOKEN = 'secret';
  const b = fakeFetch(okTickets);
  await sendExpoPush(messages(1), b.impl);
  assert.equal(b.calls[0].headers.Authorization, 'Bearer secret');
});

test('no messages, no requests', async () => {
  const { calls, impl } = fakeFetch(okTickets);
  const result = await sendExpoPush([], impl);
  assert.equal(calls.length, 0);
  assert.equal(result.sent, 0);
});
