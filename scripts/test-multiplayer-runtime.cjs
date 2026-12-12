const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
// Unit tests for the multiplayer runtime (verified identity, realtime events with
// polling fallback, heartbeat fencing, ICE refresh). fetch, WebSocket and
// RTCPeerConnection are stubbed; WebCrypto is Node's.
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true }, fileName: filename }).outputText, filename);

const routes = fs.readFileSync('src/routes/MultiplayerRoute.ts', 'utf8');
const api = fs.readFileSync('src/api/Multiplayer.ts', 'utf8');

const { Config } = require('../src/config/index.ts');
const Multiplayer = require('../src/api/Multiplayer.ts').default;
const R = require('../src/util/MultiplayerRuntime.ts');

const API = 'https://api.example.test/api';
const TITLE = '11111111-1111-1111-1111-111111111111';
const LOBBY = '22222222-2222-2222-2222-222222222222';
Config.setConfig(API, 'title-token');

let calls = [];
let handlers = [];
const reply = (status, body, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => headers[name] ?? headers[name.toLowerCase()] ?? null },
  json: async () => body,
});
global.fetch = async (url, init) => {
  const call = { url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined };
  calls.push(call);
  for (const [match, respond] of handlers) {
    if (match(call)) return respond(call);
  }
  return reply(404, { message: 'unhandled ' + url });
};
const on = (method, pathPart, respond) => handlers.push([(c) => c.method === method && c.url.includes(pathPart), respond]);
const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
// Waits for a condition instead of a fixed delay so slow machines do not flake.
const until = async (condition, timeoutMs = 3000) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) throw new Error('timed out waiting for condition');
    await tick(5);
  }
};
const b64u = (buf) => Buffer.from(buf).toString('base64url');

beforeEach(() => { calls = []; handlers = []; Multiplayer.clearPlayerToken(); });
afterEach(() => { Multiplayer.clearPlayerToken(); });

test('routes and API methods exist for identity, ICE, heartbeat, events, snapshots, settings', () => {
  [
    '/titles/{title_id}/multiplayer/.well-known/jwks.json',
    '/titles/{title_id}/multiplayer/identity/guest',
    '/titles/{title_id}/multiplayer/identity/account',
    '/titles/{title_id}/multiplayer/identity/handoffs',
    '/titles/{title_id}/multiplayer/identity/claim',
    '/titles/{title_id}/multiplayer/identity/refresh',
    '/titles/{title_id}/multiplayer/identity/verify',
    '/titles/{title_id}/multiplayer/ice-servers',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/heartbeat',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/events',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/snapshots',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/snapshots/latest',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/connectivity',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/kick',
    '/titles/{title_id}/multiplayer/lobbies/{lobby_id}/invite',
    '/titles/{title_id}/multiplayer/settings',
    '/titles/{title_id}/multiplayer/health',
  ].forEach((route) => assert(routes.includes(route), `Missing multiplayer route: ${route}`));
  [
    'getPlayerJwks', 'issueGuestIdentity', 'issueAccountIdentity', 'createIdentityHandoff', 'claimIdentityHandoff',
    'refreshPlayerToken', 'verifyPlayerToken', 'getIceServers', 'heartbeatLobby', 'listLobbyEvents', 'uploadLobbySnapshot',
    'getLatestLobbySnapshot', 'reportConnectivity', 'kickLobbyMember', 'invitePlayer', 'getMultiplayerSettings',
    'updateMultiplayerSettings', 'getMultiplayerHealth', 'createPlayerSession', 'verifyPeerIdentity', 'connectLobbyEvents',
    'startLobbyHeartbeat', 'createPeerConnection', 'setPlayerToken',
    // existing methods stay
    'createLobby', 'joinLobby', 'negotiateRealtime', 'createVoiceRoom', 'reserveServer',
  ].forEach((method) => assert(typeof Multiplayer[method] === 'function', `Missing Multiplayer.${method}`));
  assert(!api.includes('Requests.processRoute(MultiplayerRoute'), 'All multiplayer calls must go through Multiplayer.request so the PST header is sent');
  assert.deepEqual(Multiplayer.disconnectReasons, ['peer_unreachable', 'relay_unavailable', 'host_lost', 'migrating']);
});

function pstFor(jti, exp = Math.floor(Date.now() / 1000) + 900) {
  const header = b64u(JSON.stringify({ alg: 'EdDSA', kid: 'k1', typ: 'JWT' }));
  const payload = b64u(JSON.stringify({ jti, exp, sub: 'guest_1', aud: TITLE }));
  return `${header}.${payload}.sig`;
}

test('player session issues a guest PST, stores guest_secret, refreshes with a proof over the jti', async () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  let guestCalls = 0;
  on('POST', '/identity/guest', (call) => {
    guestCalls++;
    assert.equal(call.headers.Authorization, 'Bearer title-token');
    assert.equal(call.body.install_id, 'install-0001');
    assert.ok(call.body.public_jwk.x);
    assert.equal(call.body.public_jwk.d, undefined, 'private key must never be sent');
    if (guestCalls === 2) assert.equal(call.body.guest_secret, 'secret-1');
    return reply(201, { data: { player_id: 'guest_1', kind: 'guest', player_token: pstFor('jti-1'), expires_at: new Date(Date.now() + 900000).toISOString(), refresh_before: new Date(Date.now() + 780000).toISOString(), guest_secret: `secret-${guestCalls}` } });
  });

  const session = await Multiplayer.createPlayerSession({ title_id: TITLE, install_id: 'install-0001', storage });
  assert.equal(session.playerId, 'guest_1');
  assert.equal(Multiplayer.getPlayerToken(), pstFor('jti-1'));
  assert.equal(store.get(`glitch_mp_guest_secret:${TITLE}:install-0001`), 'secret-1');

  const jwk = calls[0].body.public_jwk;
  on('POST', '/identity/refresh', async (call) => {
    assert.equal(call.headers['X-Glitch-Player-Token'], pstFor('jti-1'));
    const alg = jwk.kty === 'OKP' ? { name: 'Ed25519' } : { name: 'ECDSA', namedCurve: 'P-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
    const ok = await crypto.subtle.verify(jwk.kty === 'OKP' ? { name: 'Ed25519' } : { name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(call.body.proof, 'base64url'), new TextEncoder().encode('glitch-pst-refresh:jti-1'));
    assert.ok(ok, 'refresh proof must sign glitch-pst-refresh:{jti}');
    return reply(200, { data: { player_id: 'guest_1', kind: 'guest', player_token: pstFor('jti-2'), expires_at: new Date(Date.now() + 900000).toISOString(), refresh_before: new Date(Date.now() + 780000).toISOString() } });
  });
  await session.refresh();
  assert.equal(Multiplayer.getPlayerToken(), pstFor('jti-2'));

  const proof = await session.proveIdentity('nonce-123456');
  assert.equal(proof.player_token, pstFor('jti-2'));
  assert.ok(proof.proof.length > 40);
  session.stop();
  assert.equal(Multiplayer.getPlayerToken(), null);

  await Multiplayer.createPlayerSession({ title_id: TITLE, install_id: 'install-0001', storage }).then((s) => s.stop());
  assert.equal(guestCalls, 2);
});

test('offline peer verification checks the JWKS signature, audience and the nonce proof', async () => {
  const signing = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const signingJwk = await crypto.subtle.exportKey('jwk', signing.publicKey);
  const holder = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const holderJwk = await crypto.subtle.exportKey('jwk', holder.publicKey);
  const make = async (aud) => {
    const h = b64u(JSON.stringify({ alg: 'EdDSA', kid: 'k-rot', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const p = b64u(JSON.stringify({ iss: 'https://api.glitch.fun', aud, sub: 'guest_9', kind: 'guest', iat: now, nbf: now, exp: now + 900, jti: 'j', cnf: { jwk: { kty: 'EC', crv: 'P-256', x: holderJwk.x, y: holderJwk.y } } }));
    const sig = await crypto.subtle.sign({ name: 'Ed25519' }, signing.privateKey, new TextEncoder().encode(`${h}.${p}`));
    return `${h}.${p}.${b64u(sig)}`;
  };
  let jwksFetches = 0;
  on('GET', '/.well-known/jwks.json', () => { jwksFetches++; return reply(200, { keys: jwksFetches === 1 ? [] : [{ kty: 'OKP', crv: 'Ed25519', x: signingJwk.x, kid: 'k-rot', alg: 'EdDSA' }] }); });
  const sign = async (msg) => b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, holder.privateKey, new TextEncoder().encode(msg)));

  const token = await make(TITLE);
  const proof = await sign(`glitch-pst-proof:${TITLE}:nonce-abcdef`);
  const ok = await Multiplayer.verifyPeerIdentity({ title_id: TITLE, player_token: token, nonce: 'nonce-abcdef', proof, offline: true });
  assert.equal(ok.valid, true);
  assert.equal(ok.player_id, 'guest_9');
  assert.equal(ok.proof_checked, true);
  assert.equal(ok.ban_checked, false);
  assert.equal(jwksFetches, 2, 'an unknown kid forces one JWKS refetch (key rotation)');

  const replayed = await Multiplayer.verifyPeerIdentity({ title_id: TITLE, player_token: token, nonce: 'different-nonce', proof, offline: true });
  assert.equal(replayed.reason, 'invalid_proof');
  const other = await Multiplayer.verifyPeerIdentity({ title_id: TITLE, player_token: await make('other-title'), nonce: 'nonce-abcdef', offline: true });
  assert.equal(other.reason, 'wrong_audience');
  const tampered = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  assert.equal((await Multiplayer.verifyPeerIdentity({ title_id: TITLE, player_token: tampered, nonce: 'n', offline: true })).valid, false);

  on('POST', '/identity/verify', (call) => reply(200, { data: { valid: false, reason: 'player_banned', player_id: 'guest_9', proof_checked: true } }));
  const server = await Multiplayer.verifyPeerIdentity({ title_id: TITLE, player_token: token, nonce: 'nonce-abcdef', proof });
  assert.equal(server.reason, 'player_banned');
  assert.equal(server.ban_checked, true);
});

const event = (sequence, type = 'lobby.updated') => ({ event_id: `e${sequence}`, type, title_id: TITLE, lobby_id: LOBBY, sequence, host_epoch: 0, occurred_at: new Date().toISOString(), data: {} });

test('lobby events fall back to ETag polling when realtime is not configured', async () => {
  Multiplayer.setPlayerToken('pst');
  on('POST', '/realtime/negotiate', (call) => {
    assert.deepEqual(call.body.scopes, [{ type: 'lobby', id: LOBBY }]);
    return reply(200, { data: { configured: false, url: null, fallback: { mode: 'polling', suggested_interval_ms: 10 } } });
  });
  let polls = 0;
  on('GET', '/events', (call) => {
    polls++;
    assert.equal(call.headers['X-Glitch-Player-Token'], 'pst');
    if (polls === 1) return reply(200, { data: [event(2), event(1)] }, { ETag: 'W/"a"' });
    if (polls === 2) { assert.equal(call.headers['If-None-Match'], 'W/"a"'); assert.ok(call.url.includes('after_sequence=2')); return reply(304, null, { ETag: 'W/"a"' }); }
    return reply(200, { data: [event(2), event(3)] }, { ETag: 'W/"b"' });
  });
  const seen = [];
  const stream = await Multiplayer.connectLobbyEvents({ title_id: TITLE, lobby_id: LOBBY, onEvent: (e) => seen.push(e.sequence), WebSocketImpl: function () { throw new Error('must not open a socket'); } });
  await until(() => seen.length >= 3);
  stream.close();
  assert.equal(stream.mode, 'closed');
  assert.deepEqual(seen, [1, 2, 3], 'events are delivered once, in order');
});

test('realtime socket delivers pushes, fills gaps from history, and drops to polling on close', async () => {
  on('POST', '/realtime/negotiate', () => reply(200, { data: { configured: true, url: 'wss://example.webpubsub.azure.com/client/hubs/mp?access_token=x', subprotocol: 'json.webpubsub.azure.v1', expires_at: new Date(Date.now() + 3600000).toISOString(), fallback: { suggested_interval_ms: 10 } } }));
  let history = [event(1)];
  on('GET', '/events', (call) => {
    const after = Number(new URL(call.url).searchParams.get('after_sequence'));
    return reply(200, { data: history.filter((e) => e.sequence > after) });
  });
  const sockets = [];
  function FakeSocket(url, protocol) { this.url = url; this.protocol = protocol; this.closed = false; sockets.push(this); }
  FakeSocket.prototype.close = function () { this.closed = true; };
  const seen = [];
  const modes = [];
  const stream = await Multiplayer.connectLobbyEvents({ title_id: TITLE, lobby_id: LOBBY, onEvent: (e) => seen.push(e.sequence), onModeChange: (m) => modes.push(m), WebSocketImpl: FakeSocket, max_poll_interval_ms: 20 });
  const ws = sockets[0];
  assert.equal(ws.protocol, 'json.webpubsub.azure.v1');
  ws.onopen();
  await until(() => seen.length >= 1);
  assert.deepEqual(seen, [1], 'catch-up on connect');
  ws.onmessage({ data: JSON.stringify({ type: 'message', from: 'group', group: `${TITLE}:lobby:${LOBBY}`, dataType: 'json', data: event(2) }) });
  ws.onmessage({ data: JSON.stringify({ type: 'message', from: 'group', data: event(2) }) });
  history = [event(1), event(2), event(3), event(4)];
  ws.onmessage({ data: JSON.stringify({ type: 'message', from: 'group', data: event(4) }) });
  await until(() => seen.length >= 4);
  assert.deepEqual(seen, [1, 2, 3, 4], 'duplicates dropped, gap filled in order');
  history.push(event(5));
  ws.onclose();
  await until(() => seen.length >= 5);
  assert.equal(modes[0], 'realtime');
  assert.ok(modes.includes('polling'));
  assert.deepEqual(seen, [1, 2, 3, 4, 5]);
  stream.close();
});

test('heartbeat reports status and tells a stale host to step down', async () => {
  let beats = 0;
  on('POST', '/heartbeat', (call) => {
    beats++;
    if (beats === 1) { assert.deepEqual(call.body, { as_host: true, host_epoch: 3 }); return reply(200, { data: { state: 'in_game', host_epoch: 4, owner_player_id: 'b', you_are_host: false, step_down: true, next_heartbeat_ms: 10 } }); }
    assert.deepEqual(call.body, { as_host: false });
    return reply(200, { data: { state: 'in_game', host_epoch: 4, owner_player_id: 'b', you_are_host: false, step_down: false, next_heartbeat_ms: 10 } });
  });
  let stepped = null;
  const hb = Multiplayer.startLobbyHeartbeat({ title_id: TITLE, lobby_id: LOBBY, asHost: true, hostEpoch: 3, onStepDown: (s) => { stepped = s; } });
  await until(() => beats >= 2 && stepped !== null);
  hb.stop();
  assert.equal(stepped.host_epoch, 4);
  assert.ok(beats >= 2);
});

test('peer connection uses per-player ICE, refreshes with restartIce, and reports reason codes', async () => {
  let issued = 0;
  on('POST', '/ice-servers', (call) => {
    issued++;
    assert.deepEqual(call.body, { lobby_id: LOBBY });
    return reply(200, { data: { ice_servers: [{ urls: 'stun:stun.example:3479' }, { urls: ['turn:turn.example:3479?transport=udp'], username: `u${issued}`, credential: `c${issued}` }], ice_transport_policy: 'all', ttl_seconds: 60, expires_at: new Date(Date.now() + 60000).toISOString(), refresh_at: new Date(Date.now() + 1000).toISOString(), relay_available: issued > 1, relay_unavailable_reason: issued > 1 ? null : 'relay_quota_exceeded', providers: ['coturn'], player_id: 'p1' } });
  });
  const configs = [];
  let restarted = 0;
  function FakePC(config) { this.config = config; this.connectionState = 'new'; configs.push(config); }
  FakePC.prototype.getConfiguration = function () { return this.config; };
  FakePC.prototype.setConfiguration = function (c) { this.config = c; configs.push(c); };
  FakePC.prototype.restartIce = function () { restarted++; };
  FakePC.prototype.close = function () { this.connectionState = 'closed'; };
  FakePC.prototype.getStats = async function () {
    return new Map([
      ['t', { id: 't', type: 'transport', selectedCandidatePairId: 'cp' }],
      ['cp', { id: 'cp', type: 'candidate-pair', state: 'succeeded', localCandidateId: 'l', remoteCandidateId: 'r', currentRoundTripTime: 0.042, bytesSent: 100, bytesReceived: 50 }],
      ['l', { id: 'l', type: 'local-candidate', candidateType: 'relay', relayProtocol: 'tcp' }],
      ['r', { id: 'r', type: 'remote-candidate', candidateType: 'srflx' }],
    ]);
  };
  const reasons = [];
  const peer = await Multiplayer.createPeerConnection({ title_id: TITLE, lobby_id: LOBBY, peer_player_id: 'p2', RTCPeerConnectionImpl: FakePC, onReason: (r) => reasons.push(r) });
  assert.equal(configs[0].iceServers[1].username, 'u1');
  peer.pc.connectionState = 'failed';
  peer.pc.onconnectionstatechange();
  assert.deepEqual(reasons, ['relay_unavailable']);

  peer.pc.connectionState = 'connected';
  peer.pc.onconnectionstatechange();
  await peer.refreshIce();
  assert.equal(peer.ice.relay_available, true);
  assert.equal(configs[configs.length - 1].iceServers[1].username, 'u2');
  assert.equal(restarted, 1);
  const report = await peer.connectivityReport();
  assert.deepEqual(report, { peer_player_id: 'p2', outcome: 'relay', local_candidate_type: 'relay', remote_candidate_type: 'srflx', relay_protocol: 'tcp', rtt_ms: 42, relay_bytes: 150 });
  peer.pc.connectionState = 'failed';
  peer.pc.onconnectionstatechange();
  assert.deepEqual(reasons, ['relay_unavailable', 'peer_unreachable']);
  peer.close();
});

test('429 responses surface retry_after and limit_scope', async () => {
  on('POST', '/ice-servers', () => reply(429, { message: 'slow down', error_code: 'rate_limited', limit_scope: 'player', retry_after: 7 }));
  await assert.rejects(R.fetchIceServers({ getToken: () => null, setToken: () => {} }, TITLE), (error) => error.error_code === 'rate_limited' && error.retry_after === 7 && error.body.limit_scope === 'player');
});
