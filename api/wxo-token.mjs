import crypto from 'node:crypto';

const COOKIE = '__Host-edusimplify_demo';
const SESSION_TTL = 8 * 60 * 60;
const TOKEN_TTL = 15 * 60;
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, private',
    'X-Content-Type-Options': 'nosniff', ...headers },
});
const hash = (s) => crypto.createHash('sha256').update(s).digest();
const equal = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
const mac = (value, secret) => crypto.createHmac('sha256', secret).update(value).digest('base64url');
const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
function sessionFrom(request, secret, now) {
  const cookie = (request.headers.get('cookie') || '').split(';').map(x => x.trim())
    .find(x => x.startsWith(COOKIE + '='));
  const raw = cookie?.slice(COOKIE.length + 1);
  if (!raw || raw.length > 512) return null;
  const [payload, signature, extra] = raw.split('.');
  if (!payload || !signature || extra !== undefined || !equal(signature, mac(payload, secret))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return /^demo-[a-f0-9-]{36}$/.test(data.sub) && Number.isInteger(data.exp) && data.exp > now ? data : null;
  } catch { return null; }
}
export function createHandler(env = process.env, clock = () => Math.floor(Date.now() / 1000)) {
  return async function handle(request) {
    const code = env.WXO_DEMO_ACCESS_CODE;
    const secret = env.WXO_DEMO_SESSION_SECRET;
    const privateKey = env.WXO_JWT_PRIVATE_KEY;
    if (!code || code.length < 16 || !secret || secret.length < 32 || !privateKey) {
      return json({ error: 'Live demo is not configured.' }, 503);
    }
    const now = clock();
    const url = new URL(request.url);
    if (request.method === 'POST') {
      if (request.headers.get('origin') !== url.origin || !request.headers.get('content-type')?.startsWith('application/json')) {
        return json({ error: 'Invalid request.' }, 403);
      }
      try {
        const body = await request.text();
        if (body.length > 1024) return json({ error: 'Invalid request.' }, 400);
        const submitted = JSON.parse(body)?.code;
        if (typeof submitted !== 'string' || !equal(submitted, code)) {
          return json({ error: 'Incorrect demo access code.' }, 401);
        }
        const payload = encode({ sub: 'demo-' + crypto.randomUUID(), exp: now + SESSION_TTL });
        return json({ authorized: true }, 200, {
          'Set-Cookie': COOKIE + '=' + payload + '.' + mac(payload, secret) + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + SESSION_TTL,
        });
      } catch { return json({ error: 'Invalid request.' }, 400); }
    }
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST' });
    const session = sessionFrom(request, secret, now);
    if (!session) return json({ error: 'Demo access required.' }, 401);
    if (url.searchParams.get('status') === '1') return json({ authorized: true });
    try {
      const expiresAt = Math.min(now + TOKEN_TTL, session.exp);
      if (expiresAt - now < 180) return json({ error: 'Demo session expiring; reopen the demo.' }, 401);
      const signingInput = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({ sub: session.sub, iat: now, exp: expiresAt });
      const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput), privateKey.replace(/\\n/g, '\n')).toString('base64url');
      return json({ token: signingInput + '.' + signature, expiresAt, expiresIn: expiresAt - now });
    } catch { return json({ error: 'AI token service is unavailable.' }, 503); }
  };
}

export default { fetch: createHandler() };
