const assert = require('node:assert/strict');
const { test, beforeEach } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
// Unit tests for the HttpOnly shared-session changes (plan section 0b). jsdom
// enforces cookie Domain/Secure rules, but HttpOnly cookies set by the API are
// out of scope here: fetch is stubbed.
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }, fileName: filename }).outputText, filename);

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://www.glitch.fun/' });
global.window = dom.window;
global.document = dom.window.document;

const Storage = require('../src/util/Storage.ts').default;
const Session = require('../src/util/Session.ts').default;
const { Config } = require('../src/config/index.ts');

Config.setBaseUrl('https://api.glitch.fun/api');
Storage.setRootDomain('.glitch.fun');

const API = 'https://api.glitch.fun/api';
const calls = [];
let nextResponses = [];
global.fetch = async (url, init) => {
  calls.push({ url, init });
  const [status, body] = nextResponses.shift() || [200, {}];
  return { ok: status >= 200 && status < 300, status, json: async () => body };
};
const user = (token = 'session-token') => ({ id: 'u1', first_name: 'P', last_name: 'L', username: 'pl', email: 'p@example.com', token: { access_token: token, expires_in: 3600 } });

const cookieWrites = [];
const cookieDescriptor = Object.getOwnPropertyDescriptor(dom.window.Document.prototype, 'cookie');
Object.defineProperty(document, 'cookie', {
  configurable: true,
  get() { return cookieDescriptor.get.call(document); },
  set(value) { cookieWrites.push(value); cookieDescriptor.set.call(document, value); },
});

function expireAll() {
  for (const entry of document.cookie.split(';')) {
    const name = entry.split('=')[0].trim();
    if (!name) continue;
    cookieDescriptor.set.call(document, `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
    cookieDescriptor.set.call(document, `${name}=; Path=/; Domain=.glitch.fun; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
  }
}

beforeEach(() => {
  expireAll();
  window.localStorage.clear();
  cookieWrites.length = 0;
  calls.length = 0;
  nextResponses = [];
  Session.end();
  cookieWrites.length = 0;
});

test('the token, expiry and email are never written to document.cookie', () => {
  Session.processAuthentication(user('secret-token'));

  assert.equal(Storage.getAuthToken(), 'secret-token');
  assert.equal(Session.getEmail(), 'p@example.com');
  assert.ok(!document.cookie.includes('secret-token'), document.cookie);
  assert.ok(!/(^|; )email=/.test(document.cookie), document.cookie);
  assert.ok(!/(^|; )glitch_token_expiry=/.test(document.cookie), document.cookie);
  const leaked = cookieWrites.filter((value) => /^(glitch_auth_token|glitch_token_expiry|email)=[^;]/.test(value));
  assert.deepEqual(leaked, []);
  // Display keys are still shared.
  assert.match(document.cookie, /(^|; )username=/);
});

test('a planted token cookie is never read', () => {
  cookieDescriptor.set.call(document, `glitch_auth_token=${encodeURIComponent(JSON.stringify('planted'))}; Path=/; Domain=.glitch.fun`);
  assert.equal(Storage.getAuthToken(), null);
  assert.equal(Session.isLoggedIn(), false);
});

test('fetchSharedSession loads the token from GET /auth/session with credentials', async () => {
  nextResponses = [[200, { data: user('from-session') }]];

  const loaded = await Session.fetchSharedSession();

  assert.equal(loaded.id, 'u1');
  assert.equal(calls[0].url, `${API}/auth/session`);
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.credentials, 'include');
  assert.equal(calls[0].init.headers['X-Glitch-Client'], '1');
  assert.equal(calls[0].init.headers.Authorization, undefined);
  assert.equal(Storage.getAuthToken(), 'from-session');
  assert.equal(Config.getAuthToken(), 'from-session');
  assert.ok(!document.cookie.includes('from-session'));
});

test('fetchSharedSession returns null when signed out and throws when refused', async () => {
  nextResponses = [[401, { error: 'no_session' }], [403, { error: 'origin_not_allowed' }]];
  assert.equal(await Session.fetchSharedSession(), null);
  await assert.rejects(() => Session.fetchSharedSession(), /403/);
});

test('upgradeLegacySession exchanges the old cookie token once and erases it', async () => {
  cookieDescriptor.set.call(document, `glitch_auth_token=${encodeURIComponent(JSON.stringify('legacy-token'))}; Path=/; Domain=.glitch.fun`);
  nextResponses = [[200, { data: user('fresh-token') }]];

  const upgraded = await Session.upgradeLegacySession();

  assert.equal(upgraded.token.access_token, 'fresh-token');
  assert.equal(calls[0].url, `${API}/auth/session/upgrade`);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer legacy-token');
  assert.deepEqual(JSON.parse(calls[0].init.body), { legacy: true });
  assert.ok(!document.cookie.includes('legacy-token'));
  assert.equal(Storage.getAuthToken(), 'fresh-token');

  calls.length = 0;
  assert.equal(await Session.upgradeLegacySession(), null);
  assert.equal(calls.length, 0);
});

test('establishSharedSession and signOutSharedSession call the session endpoints', async () => {
  Session.processAuthentication(user('login-token'));
  nextResponses = [[200, { data: user('ignored') }], [200, { signed_out: true }]];

  assert.equal(await Session.establishSharedSession(), true);
  assert.equal(calls[0].url, `${API}/auth/session/upgrade`);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer login-token');
  assert.deepEqual(JSON.parse(calls[0].init.body), {});

  await Session.signOutSharedSession();
  assert.equal(calls[1].url, `${API}/auth/session/logout`);
  assert.equal(calls[1].init.headers.Authorization, 'Bearer login-token');
  assert.equal(calls[1].init.credentials, 'include');
  assert.equal(Storage.getAuthToken(), null);
});
