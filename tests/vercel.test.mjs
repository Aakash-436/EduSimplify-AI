import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createHandler } from '../api/wxo-token.mjs';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = {
  WXO_DEMO_ACCESS_CODE: 'test-only-code-0123456789',
  WXO_DEMO_SESSION_SECRET: 'test-only-session-secret-01234567890123456789',
  WXO_JWT_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }),
};
const url = 'https://demo.example/api/wxo-token';
const login = (code, origin = 'https://demo.example') => new Request(url, {
  method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ code }),
});
test('missing credentials fail closed', async () => {
  assert.equal((await createHandler({})(new Request(url))).status, 503);
});
test('anonymous, fake cookie, invalid code and cross-origin denied', async () => {
  const handler = createHandler(env);
  assert.equal((await handler(new Request(url))).status, 401);
  assert.equal((await handler(new Request(url, { headers: { Cookie: '__Host-edusimplify_demo=forged.test' } }))).status, 401);
  assert.equal((await handler(login('wrong'))).status, 401);
  assert.equal((await handler(login(env.WXO_DEMO_ACCESS_CODE, 'https://other.example'))).status, 403);
});
test('valid access signs unique short-lived IBM JWT and expires', async () => {
  let now = 1700000000;
  const handler = createHandler(env, () => now);
  const response = await handler(login(env.WXO_DEMO_ACCESS_CODE));
  assert.equal(response.status, 200);
  const fullCookie = response.headers.get('set-cookie');
  assert.match(fullCookie, /HttpOnly; Secure; SameSite=Strict/);
  const cookie = fullCookie.split(';')[0];
  const get = (query = '', c = cookie) => handler(new Request(url + query, { headers: { Cookie: c } }));
  assert.deepEqual(await (await get('?status=1')).json(), { authorized: true });
  const result = await get();
  assert.match(result.headers.get('cache-control'), /no-store/);
  const { token, expiresAt } = await result.json();
  const [head, payload, signature] = token.split('.');
  assert.equal(crypto.verify('RSA-SHA256', Buffer.from(head + '.' + payload), publicKey, Buffer.from(signature, 'base64url')), true);
  assert.equal(expiresAt, now + 900);
  assert.match(JSON.parse(Buffer.from(payload, 'base64url')).sub, /^demo-/);
  assert.equal((await get('', cookie + 'x')).status, 401);
  const second = await handler(login(env.WXO_DEMO_ACCESS_CODE));
  assert.notEqual(second.headers.get('set-cookie').split(';')[0], cookie);
  now += 8 * 60 * 60 + 1;
  assert.equal((await get()).status, 401);
});
