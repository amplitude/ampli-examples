import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createCollector } from './proxy.mjs';

const origin = process.env.PUBLIC_ORIGIN || 'http://localhost:3000';
const region = process.env.AMPLITUDE_REGION || 'US';
const collect = createCollector({ origin, region });
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);
const server = createServer(async (req, res) => {
  if (req.url?.startsWith('/collect')) return collect(req, res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  if (req.url === '/config.json') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ apiKey: process.env.AMPLITUDE_API_KEY || '', region }));
  }
  const file = files.get(req.url);
  if (!file) { res.writeHead(404); return res.end(); }
  try {
    const body = await readFile(new URL('./public/' + file[0], import.meta.url));
    res.writeHead(200, { 'content-type': file[1] });
    res.end(body);
  } catch {
    res.writeHead(503);
    res.end('Run pnpm build before starting the server.');
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Demo available at ' + origin));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 12000).unref();
});
