import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

const HOST = process.env.WXO_TOKEN_HOST || '127.0.0.1';
const PORT = Number(process.env.WXO_TOKEN_PORT || 8787);
const TTL_SECONDS = Math.max(60, Number(process.env.WXO_JWT_TTL_SECONDS || 3600));
const PRIVATE_KEY_PATH = process.env.WXO_JWT_PRIVATE_KEY_PATH
  ? path.resolve(process.env.WXO_JWT_PRIVATE_KEY_PATH)
  : path.join(PROJECT_ROOT, 'secrets', 'private.pem');
const COOKIE_NAME = 'wxo_anon_sub';

function loadPrivateKey() {
  if (!fs.existsSync(PRIVATE_KEY_PATH)) {
    throw new Error(
      `Private key not found at ${PRIVATE_KEY_PATH}. Run node server/generateKeys.mjs first.`,
    );
  }
  return fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signRs256Jwt(payload, privateKeyPem) {
  const headerSegment = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payloadSegment = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput), privateKeyPem);
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function getOrCreateSubject(req) {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[COOKIE_NAME];
  if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
    return { sub: existing, isNew: false };
  }
  return { sub: `anon-${crypto.randomUUID()}`, isNew: true };
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

let cachedPrivateKey = null;
try {
  cachedPrivateKey = loadPrivateKey();
  console.log(`[wxo-token-server] Loaded RS256 private key from ${PRIVATE_KEY_PATH}`);
} catch (err) {
  console.error(`[wxo-token-server] ${err instanceof Error ? err.message : String(err)}`);
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (requestUrl.pathname === '/api/health') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    sendJson(res, 200, {
      ok: Boolean(cachedPrivateKey),
      keyLoaded: Boolean(cachedPrivateKey),
      ttlSeconds: TTL_SECONDS,
    });
    return;
  }

  if (requestUrl.pathname === '/api/wxo-token') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    try {
      if (!cachedPrivateKey) {
        cachedPrivateKey = loadPrivateKey();
      }
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Unable to load RS256 private key',
      });
      return;
    }

    const { sub, isNew } = getOrCreateSubject(req);
    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + TTL_SECONDS;

    const token = signRs256Jwt(
      {
        sub,
        iat: nowSec,
        exp: expSec,
      },
      cachedPrivateKey,
    );

    const headers = {};
    if (isNew) {
      headers['Set-Cookie'] =
        `${COOKIE_NAME}=${encodeURIComponent(sub)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}`;
    }

    sendJson(
      res,
      200,
      {
        token,
        expiresAt: expSec,
        expiresIn: TTL_SECONDS,
      },
      headers,
    );
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[wxo-token-server] Listening at http://${HOST}:${PORT}/api/wxo-token`);
});
