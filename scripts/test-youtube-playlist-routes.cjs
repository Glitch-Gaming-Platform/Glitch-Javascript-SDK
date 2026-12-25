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
const Scheduler = require('../src/api/Scheduler.ts').default;
const SocialPosts = require('../src/api/SocialPosts.ts').default;
const Requests = require('../src/util/Requests.ts').default;

test('YouTube playlist methods call their exact routes', async () => {
  const requests = [];
  Requests.setBaseUrl('https://api.example.test/api');
  Requests.setAuthToken('developer-jwt');
  axios.defaults.adapter = async config => { requests.push(config); return { status: 200, statusText: 'OK', config, headers: {}, data: { data: {} } }; };
  const base = '/api/schedulers/scheduler-1/youtube/playlists';
  const cases = [
    ['GET', base, null, () => Scheduler.getYouTubePlaylists('scheduler-1', { q: 'Episodes', refresh: 1 })],
    ['POST', base, { title: 'Episodes', privacy_status: 'unlisted' }, () => Scheduler.createYouTubePlaylist('scheduler-1', { title: 'Episodes', privacy_status: 'unlisted' })],
    ['POST', `${base}/videos`, { post_id: 'post-1', playlist_ids: ['PL1'] }, () => Scheduler.addVideoToYouTubePlaylists('scheduler-1', { post_id: 'post-1', playlist_ids: ['PL1'] })],
    ['POST', `${base}/PL1/feature`, { position: 0 }, () => Scheduler.featureYouTubePlaylist('scheduler-1', 'PL1', { position: 0 })],
    ['POST', '/api/socialposts', { social_platform: 'youtube', youtube_playlist_ids: ['PL1'] }, () => SocialPosts.create({ social_platform: 'youtube', youtube_playlist_ids: ['PL1'] })],
  ];
  for (const [method, path, body, run] of cases) {
    await run();
    const request = requests.at(-1);
    assert.equal(request.method.toUpperCase(), method, path);
    assert.equal(new URL(request.url).pathname, path);
    if (body) assert.deepEqual(JSON.parse(request.data), body, path);
  }
  assert.equal(new URL(requests[0].url).search, '?q=Episodes&refresh=1');
});
