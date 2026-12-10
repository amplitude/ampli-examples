import { request as httpsRequest } from 'node:https';

const ENDPOINTS = Object.freeze({
  US: 'https://api2.amplitude.com/2/httpapi',
  EU: 'https://api.eu.amplitude.com/2/httpapi',
});

// requestUpstream is a test seam, never an environment variable or URL parameter.
export function createCollector({ origin, region, requestUpstream = httpsRequest, timeoutMs = 10000 }) {
  if (!ENDPOINTS[region]) throw new Error('AMPLITUDE_REGION must be US or EU');
  if (new URL(origin).origin !== origin) throw new Error('PUBLIC_ORIGIN must be an origin without a trailing slash');
  return (req, res) => {
    const reply = (status, message) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ code: status, error: message }));
      req.resume();
    };
    if (req.url !== '/collect') return reply(404, 'Unknown collection route');
    if (req.headers.origin !== origin) return reply(403, 'Origin not allowed');
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding',
        'Access-Control-Max-Age': '600',
      });
      return res.end();
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST, OPTIONS');
      return reply(405, 'Use POST');
    }
    const type = (req.headers['content-type'] || '').split(';')[0].toLowerCase();
    if (!['application/json', 'text/plain'].includes(type)) return reply(415, 'Unsupported content type');
    const encoding = req.headers['content-encoding'];
    if (encoding && encoding !== 'gzip') return reply(415, 'Unsupported content encoding');
    const headers = { 'content-type': req.headers['content-type'], accept: 'application/json' };
    if (encoding) headers['content-encoding'] = encoding;
    if (req.headers['content-length']) headers['content-length'] = req.headers['content-length'];
    // No browser cookies, authorization or caller-supplied forwarding headers.
    const upstream = requestUpstream(ENDPOINTS[region], { method: 'POST', headers }, response => {
      res.statusCode = response.statusCode;
      for (const key of ['content-type', 'content-encoding', 'content-length', 'retry-after']) {
        if (response.headers[key] !== undefined) res.setHeader(key, response.headers[key]);
      }
      res.setHeader('Cache-Control', 'no-store');
      response.on('end', () => clearTimeout(deadline));
      response.on('error', () => res.destroy());
      response.pipe(res);
    });
    let timedOut = false;
    const deadline = setTimeout(() => {
      timedOut = true;
      upstream.destroy(new Error('Upstream timeout'));
    }, timeoutMs);
    upstream.on('error', () => {
      clearTimeout(deadline);
      req.unpipe(upstream);
      if (!res.headersSent && !res.destroyed) reply(timedOut ? 504 : 502, timedOut ? 'Upstream timeout' : 'Upstream unavailable');
      else res.destroy();
    });
    req.on('aborted', () => upstream.destroy());
    req.on('error', () => upstream.destroy());
    res.on('close', () => {
      clearTimeout(deadline);
      if (!res.writableFinished) upstream.destroy();
    });
    req.pipe(upstream);
  };
}
