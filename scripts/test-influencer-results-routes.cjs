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
const Campaigns = require('../src/api/Campaigns.ts').default;
const Requests = require('../src/util/Requests.ts').default;

test('creator results and negotiation methods call their exact routes', async () => {
  const requests = [];
  Requests.setBaseUrl('https://api.example.test/api');
  Requests.setAuthToken('creator-jwt');
  axios.defaults.adapter = async config => { requests.push(config); return { status: 200, statusText: 'OK', config, headers: {}, data: { data: {} } }; };
  const base = '/api/campaigns/campaign-1';
  const terms = { influencer_microtransaction_share_basis_points: 1500 };
  const cases = [
    ['GET', '/api/influencers/me/results', null, () => Campaigns.myInfluencerResults()],
    ['GET', `${base}/influencers/me/results`, null, () => Campaigns.influencerResults('campaign-1', 'me')],
    ['GET', `${base}/creator-results`, null, () => Campaigns.creatorResults('campaign-1')],
    ['POST', '/api/influencers/referrals/claim', { click_ids: ['click-1'] }, () => Campaigns.claimInfluencerReferral(['click-1'])],
    ['GET', `${base}/term-proposals`, null, () => Campaigns.listTermProposals('campaign-1', { status: 'pending' })],
    ['POST', `${base}/term-proposals`, { terms, message: 'Hi' }, () => Campaigns.proposeTerms('campaign-1', { terms, message: 'Hi' })],
    ['POST', `${base}/term-proposals/proposal-1/accept`, { note: 'Deal' }, () => Campaigns.answerTermProposal('campaign-1', 'proposal-1', 'accept', { note: 'Deal' })],
  ];
  for (const [method, path, body, run] of cases) {
    await run();
    const request = requests.at(-1);
    assert.equal(request.method.toUpperCase(), method, path);
    assert.equal(new URL(request.url).pathname, path);
    if (body) assert.deepEqual(JSON.parse(request.data), body, path);
  }
});
