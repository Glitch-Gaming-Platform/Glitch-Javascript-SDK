const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(result.outputText, filename);
};

const axios = require('axios');
const Credits = require('../src/api/Credits.ts').default;
const Routes = require('../src/routes/CreditsRoute.ts').default.routes;
const Requests = require('../src/util/Requests.ts').default;

const topup = 'topup-1';
const key = 'topup-intent-0123456789';

test('every credits wallet route executes with its exact transport contract', async () => {
  const requests = [];
  Requests.setBaseUrl('https://api.example.test/api');
  Requests.setAuthToken('player-account-jwt');
  Requests.setCommunityID('community-current');
  axios.defaults.adapter = async config => { requests.push(config); return { status: 200, statusText: 'OK', config, headers: {}, data: { data: { accepted: true } } }; };
  const cases = [
    ['wallet', () => Credits.wallet({ environment: 'sandbox', currency: 'EUR' })],
    ['packs', () => Credits.packs({ currency: 'EUR' })],
    ['transactions', () => Credits.transactions({ environment: 'live', page: 2, per_page: 20 })],
    ['topups', () => Credits.topups({ environment: 'live' })],
    ['createTopup', () => Credits.createTopup({ environment: 'live', credits: 1000, currency: 'USD', idempotency_key: key })],
    ['topup', () => Credits.topup(topup)],
    ['reconcileTopup', () => Credits.reconcileTopup(topup)],
    ['requestRefund', () => Credits.requestRefund({ reason: 'Bought the wrong pack', topup_id: topup })],
    ['sandboxGrant', () => Credits.sandboxGrant({ credits: 500 })],
  ];
  try {
    for (const [name, run] of cases) {
      const response = await run();
      assert.equal(response.data.data.accepted, true);
      const request = requests.at(-1);
      const expected = Routes[name].url.replace('{topup_id}', topup);
      assert.equal(new URL(request.url).pathname, '/api' + expected, name);
      assert.equal(request.method.toUpperCase(), Routes[name].method, name);
      assert(!request.url.includes('undefined'), name);
      assert.equal(new URL(request.url).searchParams.get('community_id'), null, `${name} must not inherit community context`);
      assert.equal(request.headers.get('Authorization'), 'Bearer player-account-jwt', name);
    }
  } finally { Requests.setCommunityID(undefined); }
  assert.equal(cases.length, Object.keys(Routes).length, 'Every credits route must have a runtime transport test');
  assert.deepEqual(JSON.parse(requests[4].data), { environment: 'live', credits: 1000, currency: 'USD', idempotency_key: key });
  const wallet = new URL(requests[0].url);
  assert.equal(wallet.searchParams.get('environment'), 'sandbox');
  assert.equal(wallet.searchParams.get('currency'), 'EUR');
  assert.equal(new URL(requests[2].url).search, '?environment=live&page=2&per_page=20');
});

test('there is no game-callable spend or debit method or route', () => {
  const methods = Object.getOwnPropertyNames(Credits).filter(name => typeof Credits[name] === 'function');
  for (const name of methods) assert(!/spend|debit|charge|pay|purchase|transfer|gift/i.test(name), `Unexpected credits method ${name}`);
  for (const [name, route] of Object.entries(Routes)) assert(!/spend|debit|charge|transfer|gift/i.test(name + route.url), `Unexpected credits route ${name}`);
});

test('top-ups require a stable idempotency key and safe identifiers before any request', () => {
  for (const idempotency_key of [undefined, '', 'short', 'x'.repeat(129)]) {
    assert.throws(() => Credits.createTopup({ environment: 'live', credits: 1000, currency: 'USD', idempotency_key }), /idempotency_key/);
  }
  assert.throws(() => Credits.topup('../wallet'), /identifier/);
  assert.throws(() => Credits.reconcileTopup('topup-1?x=1'), /identifier/);
});
