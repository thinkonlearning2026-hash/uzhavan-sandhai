// Checks Firebase login on the server: a good login works, and forged, old or
// foreign ones are refused. Nothing is sent to Google. This starts its own
// copy of the built API and gives it a made-up Google certificate.
//
//   npm run build -w apps/api, then with DATABASE_URL set to a seeded local
//   test database:  node apps/api/qa/firebase.mjs
//   KEEP=1 leaves the API running for trying the login pages.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createSign } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const url = process.env.DATABASE_URL ?? '';
assert.match(url, /@(localhost|127\.0\.0\.1):/, 'DATABASE_URL must be a local test database');

const dir = process.env.CERT_DIR ?? mkdtempSync(path.join(tmpdir(), 'fb-'));
const file = (name) => path.join(dir, name);
for (const n of ['google', 'forged']) {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test',
    '-keyout', file(`${n}.key`), '-out', file(`${n}.crt`)], { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
}
writeFileSync(file('preload.mjs'), `import { readFileSync } from 'node:fs';
const real = globalThis.fetch;
globalThis.fetch = (u, o) => String(u).includes('securetoken@system')
  ? Promise.resolve(Response.json({ k1: readFileSync(${JSON.stringify(file('google.crt'))}, 'utf8') }, { headers: { 'cache-control': 'max-age=3600' } }))
  : real(u, o);`);

const PORT = process.env.API_PORT ?? '3011';
const PROJECT = 'test-project';
const main = fileURLToPath(new URL('../dist/src/main.js', import.meta.url));
const server = spawn(process.execPath, ['--import', pathToFileURL(file('preload.mjs')).href, main], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  // The old way of showing codes is left on, to prove Firebase switches it off.
  env: { ...process.env, PORT, SHOW_OTP_IN_RESPONSE: 'true', FIREBASE_PROJECT_ID: PROJECT, FIREBASE_API_KEY: 'key', FIREBASE_APP_ID: 'app' },
  stdio: ['ignore', 'ignore', 'inherit'],
});

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
export function token(claims = {}, { key = 'google', header = {} } = {}) {
  const body = `${b64({ alg: 'RS256', kid: 'k1', typ: 'JWT', ...header })}.${b64({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: 'uid1', iat: now, exp: now + 3600,
    auth_time: now, phone_number: '+919999999999', firebase: { sign_in_provider: 'phone' }, ...claims })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(readFileSync(file(`${key}.key`)), 'base64url')}`;
}
async function call(method, p, body, as) {
  const res = await fetch(`http://localhost:${PORT}/api${p}`, {
    method, headers: { 'Content-Type': 'application/json', ...(as && { Authorization: `Bearer ${as}` }) },
    body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const check = (name, actual, expected) => { assert.deepEqual(actual, expected, name); console.log('PASS', name); };
const login = async (...a) => (await call('POST', '/auth/firebase', { idToken: token(...a) })).status;

try {
  for (let i = 0; i < 60; i++) {
    if (await call('GET', '/auth/login-method').catch(() => null)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  check('login pages get the settings', (await call('GET', '/auth/login-method')).body.firebase.authDomain, 'test-project.firebaseapp.com');
  const good = await call('POST', '/auth/firebase', { idToken: token() });
  check('a confirmed number logs in as that account', [good.status, good.body.user.phone, good.body.user.role], [201, '9999999999', 'ADMIN']);
  const admin = good.body.token;
  check('a forged signature is refused', await login({}, { key: 'forged' }), 401);
  check('an unsigned login is refused', (await call('POST', '/auth/firebase', { idToken: `${b64({ alg: 'none', kid: 'k1' })}.${token().split('.')[1]}.` })).status, 401);
  check('an unknown key is refused', await login({}, { header: { kid: 'nope' } }), 401);
  check("another project's login is refused", await login({ aud: 'x', iss: 'https://securetoken.google.com/x' }), 401);
  check('an expired login is refused', await login({ exp: now - 5 }), 401);
  check('an old login is refused', await login({ auth_time: now - 3600 }), 401);
  check('a login without SMS is refused', await login({ firebase: { sign_in_provider: 'custom' } }), 401);
  check('a foreign number is refused', await login({ phone_number: '+14155550100' }), 401);

  const old = await call('POST', '/auth/otp/request', { phone: '9999999999' });
  check('codes are no longer shown on screen', [old.status, old.body.devCode], [400, undefined]);

  const me = (await call('GET', '/auth/me', null, admin)).body;
  const made = await call('POST', `/staff/${me.id}/login-code`, {}, admin);
  const use = () => call('POST', '/auth/otp/verify', { phone: me.phone, code: made.body.code });
  const pos = await use();
  check('a POS code logs in', [pos.status, pos.body.user.id], [201, me.id]);
  check('a POS code works only once', (await use()).status, 401);
  check('only an admin can make POS codes', (await call('POST', `/staff/${me.id}/login-code`, {})).status, 401);
  console.log('All checks passed.');
  if (process.env.KEEP) await new Promise(() => {});
} finally {
  server.kill();
}
