import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { gzipSync } from 'node:zlib';
import { createCollector } from './proxy.mjs';

const origin = 'http://localhost:3000';
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + server.address().port)));
const close = server => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
async function fixture(fn, { status = 200, responseBody = Buffer.from('{"code":200,"events_ingested":1}'), responseHeaders = {}, region = 'US', hang = false } = {}) {
  const calls = [];
  const upstream = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    calls.at(-1).body = Buffer.concat(chunks);
    calls.at(-1).headers = req.headers;
    if (hang) return;
    res.writeHead(status, { 'content-type': 'application/json', ...responseHeaders });
    res.end(responseBody);
  });
  const upstreamOrigin = await listen(upstream);
  const collector = createServer(createCollector({ origin, region, timeoutMs: 100, requestUpstream: (url, options, cb) => {
    calls.push({ url, options });
    return request(upstreamOrigin, options, cb);
  }}));
  const collectorOrigin = await listen(collector);
  const send = (path = '/collect', { method = 'POST', headers = {}, body = Buffer.from('{"api_key":"test-key","events":[]}') } = {}) => new Promise((resolve, reject) => {
    const req = request(collectorOrigin + path, { method, headers: { origin, 'content-type': 'application/json', ...headers } }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('error', reject); req.end(body);
  });
  try { await fn({ send, calls }); }
  finally { await close(collector); await close(upstream); }
}

test('plain JSON bytes and US endpoint are preserved', () => fixture(async ({ send, calls }) => {
  const body = Buffer.from('{ "api_key": "test-key", "events": [] }');
  const result = await send('/collect', { body });
  assert.equal(result.status, 200);
  assert.deepEqual(calls[0].body, body);
  assert.equal(calls[0].url, 'https://api2.amplitude.com/2/httpapi');
}));
test('EU selects fixed EU ingestion endpoint', () => fixture(async ({ send, calls }) => {
  await send(); assert.equal(calls[0].url, 'https://api.eu.amplitude.com/2/httpapi');
}, { region: 'EU' }));
test('gzip body and content encoding remain byte-identical', () => fixture(async ({ send, calls }) => {
  const body = gzipSync(Buffer.from(JSON.stringify({ events: [{ property: 'x'.repeat(4000) }] })));
  await send('/collect', { body, headers: { 'content-encoding': 'gzip' } });
  assert.deepEqual(calls[0].body, body); assert.equal(calls[0].headers['content-encoding'], 'gzip');
}));
test('browser cookie, authorization and forged IP headers are not relayed', () => fixture(async ({ send, calls }) => {
  await send('/collect', { headers: { cookie: 'private=session', authorization: 'Bearer private', 'x-forwarded-for': '203.0.113.1' } });
  for (const key of ['cookie', 'authorization', 'x-forwarded-for']) assert.equal(calls[0].headers[key], undefined);
}));
for (const status of [400, 413, 429, 500, 503]) test('upstream ' + status + ' and JSON body remain unchanged, without proxy retries', () => {
  const body = Buffer.from(JSON.stringify({ code: status, error: 'fixture', throttled_events: [0] }));
  return fixture(async ({ send, calls }) => {
    const result = await send(); assert.equal(result.status, status); assert.deepEqual(result.body, body); assert.equal(calls.length, 1);
    assert.equal(result.headers['retry-after'], '30');
  }, { status, responseBody: body, responseHeaders: { 'retry-after': '30' } });
});
test('compressed upstream response is not decompressed or rewritten', () => {
  const body = gzipSync(Buffer.from('{"code":200}'));
  return fixture(async ({ send }) => { const r = await send(); assert.deepEqual(r.body, body); assert.equal(r.headers['content-encoding'], 'gzip'); }, { responseBody: body, responseHeaders: { 'content-encoding': 'gzip' } });
});
for (const path of ['/collect?url=https://attacker.invalid', '/collect/extra', '/other']) test('rejects non-allowlisted route ' + path, () => fixture(async ({ send, calls }) => {
  assert.equal((await send(path)).status, 404); assert.equal(calls.length, 0);
}));
test('rejects a foreign origin before forwarding', () => fixture(async ({ send, calls }) => {
  assert.equal((await send('/collect', { headers: { origin: 'https://other.invalid' } })).status, 403); assert.equal(calls.length, 0);
}));
test('preflight is local and has the exact allowed origin', () => fixture(async ({ send, calls }) => {
  const r = await send('/collect', { method: 'OPTIONS', body: undefined });
  assert.equal(r.status, 204); assert.equal(r.headers['access-control-allow-origin'], origin); assert.equal(calls.length, 0);
}));
test('GET is rejected without an upstream call', () => fixture(async ({ send, calls }) => {
  assert.equal((await send('/collect', { method: 'GET', body: undefined })).status, 405); assert.equal(calls.length, 0);
}));
test('unsupported content type is rejected', () => fixture(async ({ send, calls }) => {
  assert.equal((await send('/collect', { headers: { 'content-type': 'application/octet-stream' } })).status, 415); assert.equal(calls.length, 0);
}));
test('unsupported encoding is rejected', () => fixture(async ({ send, calls }) => {
  assert.equal((await send('/collect', { headers: { 'content-encoding': 'br' } })).status, 415); assert.equal(calls.length, 0);
}));
test('unresponsive upstream returns 504 rather than a false success', () => fixture(async ({ send }) => {
  assert.equal((await send()).status, 504);
}, { hang: true }));
test('invalid region and malformed origin fail at startup', () => {
  assert.throws(() => createCollector({ origin, region: 'APAC' }));
  assert.throws(() => createCollector({ origin: origin + '/', region: 'US' }));
});
