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
const Discounts = require('../src/api/Discounts.ts').default;
const Routes = require('../src/routes/DiscountsRoute.ts').default.routes;
const Requests = require('../src/util/Requests.ts').default;

const title = 'title-1';
const discount = 'discount-1';

test('every discount route executes with its exact transport contract', async () => {
  const requests = [];
  Requests.setBaseUrl('https://api.example.test/api');
  Requests.setAuthToken('account-token');
  axios.defaults.adapter = async config => { requests.push(config); return { status: 200, statusText: 'OK', config, headers: {}, data: { data: { accepted: true } } }; };
  const cases = [
    ['list', () => Discounts.list(title)],
    ['create', () => Discounts.create(title, { premium_percent_off: 30, start: 'now', days: 7, email_enabled: true, email_audience: 'players' })],
    ['update', () => Discounts.update(title, discount, { premium_percent_off: 35 })],
    ['end', () => Discounts.end(title, discount)],
    ['audienceEstimate', () => Discounts.audienceEstimate(title, { audience: 'players', premium_only: 1 })],
    ['previewEmail', () => Discounts.previewEmail(title, { premium_percent_off: 30, days: 7 })],
  ];
  for (const [name, run] of cases) {
    const response = await run();
    assert.equal(response.data.data.accepted, true);
    const request = requests.at(-1);
    const expected = Routes[name].url.replace('{title_id}', title).replace('{discount_id}', discount);
    assert.equal(new URL(request.url).pathname, '/api' + expected, name);
    assert.equal(request.method.toUpperCase(), Routes[name].method, name);
    assert(!request.url.includes('undefined'), name);
    assert.equal(request.headers.get('Authorization'), 'Bearer account-token', name);
  }
  assert.equal(cases.length, Object.keys(Routes).length, 'Every discount route must have a runtime transport test');
  assert.deepEqual(JSON.parse(requests[1].data), { premium_percent_off: 30, start: 'now', days: 7, email_enabled: true, email_audience: 'players' });
  const estimate = new URL(requests[4].url);
  assert.equal(estimate.searchParams.get('audience'), 'players');
  assert.equal(estimate.searchParams.get('premium_only'), '1');
});
