import Config from "../config/Config";

/**
 * Runtime helpers for Glitch multiplayer: verified player identity (PST with
 * proof of possession), lobby events over Azure Web PubSub with a polling
 * fallback, lobby heartbeats with host fencing, and WebRTC peer connections
 * with per-player ICE/TURN credentials that are refreshed before they expire.
 *
 * Exposed through Glitch.api.Multiplayer (createPlayerSession,
 * connectLobbyEvents, startLobbyHeartbeat, createPeerConnection,
 * verifyPeerIdentity). Uses fetch and WebCrypto; never logs tokens or
 * credentials.
 */

export const PLAYER_TOKEN_HEADER = 'X-Glitch-Player-Token';
export const REFRESH_PROOF_PREFIX = 'glitch-pst-refresh:';
export const PEER_PROOF_PREFIX = 'glitch-pst-proof:';

export type MultiplayerDisconnectReason = 'peer_unreachable' | 'relay_unavailable' | 'host_lost' | 'migrating';
export const MULTIPLAYER_DISCONNECT_REASONS: MultiplayerDisconnectReason[] = ['peer_unreachable', 'relay_unavailable', 'host_lost', 'migrating'];

export interface MultiplayerRuntimeContext {
    getToken(): string | null;
    setToken(token: string | null): void;
}

export class MultiplayerApiError extends Error {
    public status: number;
    public error_code: string | null;
    public retry_after: number | null;
    public body: any;

    constructor(status: number, body: any) {
        super((body && body.message) || `Glitch multiplayer request failed with ${status}`);
        this.name = 'MultiplayerApiError';
        this.status = status;
        this.body = body;
        this.error_code = (body && body.error_code) || null;
        this.retry_after = body && typeof body.retry_after === 'number' ? body.retry_after : null;
    }
}

interface CallResult {
    status: number;
    body: any;
    etag: string | null;
}

interface CallOptions {
    body?: any;
    headers?: Record<string, string>;
    authToken?: string;
    allowNotModified?: boolean;
}

export async function mpCall(ctx: MultiplayerRuntimeContext, method: string, path: string, options: CallOptions = {}): Promise<CallResult> {
    const base = (Config.getBaseUrl() || 'https://api.glitch.fun/api').replace(/\/+$/, '');
    const headers: Record<string, string> = { Accept: 'application/json' };
    const auth = options.authToken || Config.getAuthToken();
    if (auth) {
        headers['Authorization'] = `Bearer ${auth}`;
    }
    const token = ctx.getToken();
    if (token) {
        headers[PLAYER_TOKEN_HEADER] = token;
    }
    if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }
    Object.assign(headers, options.headers || {});

    const response = await fetch(base + path, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const etag = response.headers && typeof response.headers.get === 'function' ? response.headers.get('ETag') : null;
    if (response.status === 304 && options.allowNotModified) {
        return { status: 304, body: null, etag };
    }

    let body: any = null;
    try {
        body = await response.json();
    } catch (e) {
        body = null;
    }

    if (response.status < 200 || response.status >= 300) {
        throw new MultiplayerApiError(response.status, body);
    }

    return { status: response.status, body, etag };
}

// ----- encoding + WebCrypto ------------------------------------------------

export function base64UrlEncode(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(value: string): Uint8Array {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

/** Decodes a JWT payload without verifying it (to read jti/exp of your own token). */
export function decodeJwtPayload(token: string): Record<string, any> {
    const part = token.split('.')[1] || '';
    return JSON.parse(new TextDecoder().decode(base64UrlDecode(part)));
}

function subtle(): SubtleCrypto {
    const c: Crypto | undefined = (globalThis as any).crypto;
    if (!c || !c.subtle) {
        throw new Error('Glitch multiplayer identity needs WebCrypto (crypto.subtle). Use HTTPS or a current runtime.');
    }
    return c.subtle;
}

export interface MultiplayerProofKey {
    alg: 'Ed25519' | 'ES256';
    privateKey: CryptoKey;
    publicJwk: Record<string, string>;
}

/**
 * Generates the proof-of-possession key pair. The private key is
 * non-extractable; only the public JWK is ever sent to Glitch.
 */
export async function generateProofKey(): Promise<MultiplayerProofKey> {
    const s = subtle();
    try {
        const pair = await s.generateKey({ name: 'Ed25519' } as any, false, ['sign', 'verify']) as CryptoKeyPair;
        const jwk = await s.exportKey('jwk', pair.publicKey);
        return { alg: 'Ed25519', privateKey: pair.privateKey, publicJwk: { kty: 'OKP', crv: 'Ed25519', x: String(jwk.x) } };
    } catch (e) {
        const pair = await s.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']) as CryptoKeyPair;
        const jwk = await s.exportKey('jwk', pair.publicKey);
        return { alg: 'ES256', privateKey: pair.privateKey, publicJwk: { kty: 'EC', crv: 'P-256', x: String(jwk.x), y: String(jwk.y) } };
    }
}

/** base64url signature (Ed25519, or P-256 raw r||s as WebCrypto returns it). */
export async function signWithProofKey(key: MultiplayerProofKey, message: string): Promise<string> {
    const data = new TextEncoder().encode(message);
    const algorithm: any = key.alg === 'Ed25519' ? { name: 'Ed25519' } : { name: 'ECDSA', hash: 'SHA-256' };
    const signature = await subtle().sign(algorithm, key.privateKey, data);
    return base64UrlEncode(new Uint8Array(signature));
}

async function verifyWithJwk(jwk: Record<string, any>, message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    const s = subtle();
    if (jwk.kty === 'OKP' && jwk.crv === 'Ed25519') {
        const key = await s.importKey('jwk', { kty: 'OKP', crv: 'Ed25519', x: jwk.x } as any, { name: 'Ed25519' } as any, false, ['verify']);
        return s.verify({ name: 'Ed25519' } as any, key, signature, message);
    }
    if (jwk.kty === 'EC' && jwk.crv === 'P-256') {
        const key = await s.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } as any, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
        return s.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, message);
    }
    return false;
}

// ----- player session --------------------------------------------------------

export interface MultiplayerKeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export interface MultiplayerPlayerSessionOptions {
    title_id: string;
    /** Glitch install UUID (guest identity). Not needed with user_token. */
    install_id?: string;
    display_name?: string;
    /** The player's Glitch user JWT: issues an account PST instead of a guest one. */
    user_token?: string;
    /** Where guest_secret is kept. Defaults to localStorage when available. */
    storage?: MultiplayerKeyValueStorage | null;
    /** Called after every issue/refresh. */
    onToken?: (token: { player_id: string; expires_at: string; kind: string }) => void;
    onError?: (error: unknown) => void;
}

function defaultStorage(): MultiplayerKeyValueStorage | null {
    try {
        const storage = (globalThis as any).localStorage;
        return storage && typeof storage.getItem === 'function' ? storage : null;
    } catch (e) {
        return null;
    }
}

export class MultiplayerPlayerSession {
    public playerId: string | null = null;
    public kind: string | null = null;
    public expiresAt: string | null = null;
    private key: MultiplayerProofKey | null = null;
    private timer: any = null;
    private stopped = false;

    constructor(private ctx: MultiplayerRuntimeContext, private options: MultiplayerPlayerSessionOptions) {
    }

    get token(): string | null {
        return this.ctx.getToken();
    }

    private storageKey(): string {
        return `glitch_mp_guest_secret:${this.options.title_id}:${this.options.install_id}`;
    }

    private storage(): MultiplayerKeyValueStorage | null {
        return this.options.storage === undefined ? defaultStorage() : this.options.storage;
    }

    /** Issues a PST (guest or account), installs it, and schedules refresh. */
    async start(): Promise<this> {
        this.stopped = false;
        this.key = await generateProofKey();
        const base = `/titles/${this.options.title_id}/multiplayer/identity`;
        let result: CallResult;

        if (this.options.user_token) {
            result = await mpCall({ getToken: () => null, setToken: () => undefined }, 'POST', `${base}/account`, {
                authToken: this.options.user_token,
                body: { public_jwk: this.key.publicJwk },
            });
        } else {
            if (!this.options.install_id) {
                throw new Error('createPlayerSession needs install_id (guest) or user_token (account).');
            }
            const storage = this.storage();
            const secret = storage ? storage.getItem(this.storageKey()) : null;
            result = await mpCall({ getToken: () => null, setToken: () => undefined }, 'POST', `${base}/guest`, {
                body: {
                    install_id: this.options.install_id,
                    public_jwk: this.key.publicJwk,
                    ...(secret ? { guest_secret: secret } : {}),
                    ...(this.options.display_name ? { display_name: this.options.display_name } : {}),
                },
            });
            if (storage && result.body && result.body.data && result.body.data.guest_secret) {
                storage.setItem(this.storageKey(), result.body.data.guest_secret);
            }
        }

        this.install(result.body.data);
        return this;
    }

    /** Refreshes the PST with a proof signed by this session's key. */
    async refresh(): Promise<void> {
        const token = this.ctx.getToken();
        if (!token || !this.key) {
            await this.start();
            return;
        }
        const jti = decodeJwtPayload(token).jti;
        const proof = await signWithProofKey(this.key, REFRESH_PROOF_PREFIX + jti);
        try {
            const result = await mpCall(this.ctx, 'POST', `/titles/${this.options.title_id}/multiplayer/identity/refresh`, { body: { proof } });
            this.install(result.body.data);
        } catch (error) {
            if (error instanceof MultiplayerApiError && error.status === 401) {
                await this.start();
                return;
            }
            throw error;
        }
    }

    /** Answers a peer's nonce challenge: send both values to the peer. */
    async proveIdentity(nonce: string): Promise<{ player_token: string; proof: string }> {
        const token = this.ctx.getToken();
        if (!token || !this.key) {
            throw new Error('Player session not started.');
        }
        return { player_token: token, proof: await signWithProofKey(this.key, `${PEER_PROOF_PREFIX}${this.options.title_id}:${nonce}`) };
    }

    stop(): void {
        this.stopped = true;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.ctx.setToken(null);
    }

    private install(data: any): void {
        this.ctx.setToken(data.player_token);
        this.playerId = data.player_id;
        this.kind = data.kind;
        this.expiresAt = data.expires_at;
        if (this.options.onToken) {
            this.options.onToken({ player_id: data.player_id, expires_at: data.expires_at, kind: data.kind });
        }
        if (this.timer) {
            clearTimeout(this.timer);
        }
        if (this.stopped) {
            return;
        }
        const refreshAt = Date.parse(data.refresh_before || data.expires_at);
        const delay = Math.max(5000, (isNaN(refreshAt) ? Date.now() + 600000 : refreshAt) - Date.now());
        this.timer = setTimeout(() => {
            this.refresh().catch((error) => this.options.onError && this.options.onError(error));
        }, delay);
    }
}

// ----- peer verification ---------------------------------------------------

const jwksCache: Record<string, { at: number; keys: any[] }> = {};

export interface MultiplayerPeerVerification {
    valid: boolean;
    reason: string | null;
    player_id: string | null;
    kind?: string | null;
    name?: string | null;
    proof_checked: boolean;
    ban_checked: boolean;
    expires_at?: string | null;
}

/**
 * Verifies another player's PST and nonce proof. By default asks Glitch
 * (/identity/verify), which also checks bans. offline=true verifies locally
 * against the JWKS (no ban check; needs WebCrypto Ed25519).
 */
export async function verifyPeerIdentity(ctx: MultiplayerRuntimeContext, args: { title_id: string; player_token: string; nonce: string; proof?: string; offline?: boolean }): Promise<MultiplayerPeerVerification> {
    if (!args.offline) {
        const result = await mpCall(ctx, 'POST', `/titles/${args.title_id}/multiplayer/identity/verify`, {
            body: { player_token: args.player_token, nonce: args.nonce, ...(args.proof ? { proof: args.proof } : {}) },
        });
        return { ...result.body.data, ban_checked: true };
    }

    const fail = (reason: string): MultiplayerPeerVerification => ({ valid: false, reason, player_id: null, proof_checked: false, ban_checked: false });
    const parts = args.player_token.split('.');
    if (parts.length !== 3) {
        return fail('malformed');
    }
    let header: any;
    let claims: any;
    try {
        header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
        claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));
    } catch (e) {
        return fail('malformed');
    }
    if (header.alg !== 'EdDSA') {
        return fail('unsupported_algorithm');
    }

    const keys = async (force: boolean) => {
        const cached = jwksCache[args.title_id];
        if (!force && cached && Date.now() - cached.at < 300000) {
            return cached.keys;
        }
        const result = await mpCall(ctx, 'GET', `/titles/${args.title_id}/multiplayer/.well-known/jwks.json`);
        jwksCache[args.title_id] = { at: Date.now(), keys: (result.body && result.body.keys) || [] };
        return jwksCache[args.title_id].keys;
    };
    let jwk = (await keys(false)).find((key: any) => key.kid === header.kid);
    if (!jwk) {
        jwk = (await keys(true)).find((key: any) => key.kid === header.kid);
    }
    if (!jwk) {
        return fail('unknown_key');
    }

    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    if (!(await verifyWithJwk(jwk, signed, base64UrlDecode(parts[2])))) {
        return fail('bad_signature');
    }
    const now = Math.floor(Date.now() / 1000);
    if (claims.aud !== args.title_id) {
        return fail('wrong_audience');
    }
    if (typeof claims.exp !== 'number' || claims.exp + 60 < now) {
        return fail('expired');
    }
    if (typeof claims.nbf === 'number' && claims.nbf - 60 > now) {
        return fail('not_yet_valid');
    }
    if (!claims.sub || !claims.cnf || !claims.cnf.jwk) {
        return fail('missing_claims');
    }

    let proofChecked = false;
    if (args.proof) {
        const message = new TextEncoder().encode(`${PEER_PROOF_PREFIX}${args.title_id}:${args.nonce}`);
        if (!(await verifyWithJwk(claims.cnf.jwk, message, base64UrlDecode(args.proof)))) {
            return { ...fail('invalid_proof'), player_id: claims.sub };
        }
        proofChecked = true;
    }

    return {
        valid: true,
        reason: null,
        player_id: claims.sub,
        kind: claims.kind || null,
        name: claims.name || null,
        proof_checked: proofChecked,
        ban_checked: false,
        expires_at: new Date(claims.exp * 1000).toISOString(),
    };
}

// ----- lobby events: realtime with polling fallback --------------------------

export interface MultiplayerLobbyEventEnvelope {
    event_id: string;
    type: string;
    title_id: string;
    lobby_id?: string;
    player_id?: string;
    sequence?: number;
    host_epoch?: number;
    occurred_at: string;
    data: Record<string, any>;
}

export interface MultiplayerLobbyEventsOptions {
    title_id: string;
    lobby_id: string;
    onEvent: (event: MultiplayerLobbyEventEnvelope) => void;
    onModeChange?: (mode: 'realtime' | 'polling') => void;
    onError?: (error: unknown) => void;
    /** Start after this sequence (default 0: replay kept history). */
    after_sequence?: number;
    /** Base polling interval; default comes from negotiate (about 1 s). */
    poll_interval_ms?: number;
    /** Slowest polling interval when nothing changes (default 5000). */
    max_poll_interval_ms?: number;
    /** Set false to skip the WebSocket and only poll. */
    realtime?: boolean;
    /** WebSocket implementation (defaults to the global WebSocket). */
    WebSocketImpl?: any;
}

export interface MultiplayerLobbyEventStream {
    readonly mode: 'realtime' | 'polling' | 'closed';
    readonly lastSequence: number;
    close(): void;
}

export function connectLobbyEvents(ctx: MultiplayerRuntimeContext, options: MultiplayerLobbyEventsOptions): Promise<MultiplayerLobbyEventStream> {
    let mode: 'realtime' | 'polling' | 'closed' = 'polling';
    let lastSequence = options.after_sequence || 0;
    let etag: string | null = null;
    let socket: any = null;
    let pollTimer: any = null;
    let reconnectTimer: any = null;
    let renewTimer: any = null;
    let idle = 0;
    let reconnectAttempt = 0;
    let baseInterval = options.poll_interval_ms || 1000;
    const maxInterval = options.max_poll_interval_ms || 5000;
    const seenDirect: string[] = [];
    let catchingUp: Promise<void> | null = null;
    const path = `/titles/${options.title_id}/multiplayer/lobbies/${options.lobby_id}`;

    const report = (error: unknown) => options.onError && options.onError(error);
    // mode can change while a request is in flight; read it through a function
    // so TypeScript does not narrow it across awaits.
    const isClosed = () => mode === 'closed';
    const setMode = (next: 'realtime' | 'polling' | 'closed') => {
        if (mode !== next) {
            mode = next;
            if (next !== 'closed' && options.onModeChange) {
                options.onModeChange(next);
            }
        }
    };

    const deliver = (event: MultiplayerLobbyEventEnvelope) => {
        if (typeof event.sequence === 'number' && event.lobby_id) {
            if (event.sequence <= lastSequence) {
                return;
            }
            lastSequence = event.sequence;
        } else {
            if (seenDirect.indexOf(event.event_id) !== -1) {
                return;
            }
            seenDirect.push(event.event_id);
            if (seenDirect.length > 200) {
                seenDirect.shift();
            }
        }
        try {
            options.onEvent(event);
        } catch (error) {
            report(error);
        }
    };

    const fetchEvents = async (): Promise<boolean> => {
        const result = await mpCall(ctx, 'GET', `${path}/events?after_sequence=${lastSequence}&limit=200`, {
            headers: etag ? { 'If-None-Match': etag } : {},
            allowNotModified: true,
        });
        if (result.etag) {
            etag = result.etag;
        }
        if (result.status === 304 || !result.body) {
            return false;
        }
        const events: MultiplayerLobbyEventEnvelope[] = result.body.data || [];
        events.sort((a, b) => (a.sequence || 0) - (b.sequence || 0)).forEach(deliver);
        return events.length > 0;
    };

    const catchUp = (): Promise<void> => {
        if (!catchingUp) {
            catchingUp = (async () => {
                try {
                    // Page until caught up.
                    for (let i = 0; i < 20 && mode !== 'closed'; i++) {
                        if (!(await fetchEvents())) {
                            break;
                        }
                    }
                } finally {
                    catchingUp = null;
                }
            })();
        }
        return catchingUp;
    };

    const schedulePoll = (delay: number) => {
        if (pollTimer) {
            clearTimeout(pollTimer);
        }
        pollTimer = setTimeout(poll, delay);
    };

    const poll = async () => {
        pollTimer = null;
        if (mode !== 'polling') {
            return;
        }
        try {
            const changed = await fetchEvents();
            if (mode !== 'polling') {
                return;
            }
            idle = changed ? 0 : idle + 1;
            schedulePoll(idle > 3 ? Math.min(maxInterval, baseInterval * Math.pow(2, idle - 3)) : baseInterval);
        } catch (error) {
            if (mode !== 'polling') {
                return;
            }
            report(error);
            if (error instanceof MultiplayerApiError && (error.status === 403 || error.status === 404)) {
                close();
                return;
            }
            const wait = error instanceof MultiplayerApiError && error.retry_after ? error.retry_after * 1000 : maxInterval;
            schedulePoll(wait + Math.floor(Math.random() * 500));
        }
    };

    const startPolling = () => {
        setMode('polling');
        if (!pollTimer) {
            schedulePoll(0);
        }
    };

    const scheduleReconnect = () => {
        if (mode === 'closed' || reconnectTimer) {
            return;
        }
        const delay = Math.min(30000, 1000 * Math.pow(2, reconnectAttempt++)) + Math.floor(Math.random() * 500);
        reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            openRealtime().catch(report);
        }, delay);
    };

    const openRealtime = async (): Promise<void> => {
        const WS = options.WebSocketImpl || (globalThis as any).WebSocket;
        if (options.realtime === false || !WS || mode === 'closed') {
            startPolling();
            return;
        }
        let negotiated: any;
        try {
            const result = await mpCall(ctx, 'POST', `/titles/${options.title_id}/multiplayer/realtime/negotiate`, {
                body: { scopes: [{ type: 'lobby', id: options.lobby_id }] },
            });
            negotiated = result.body.data;
        } catch (error) {
            if (isClosed()) {
                return;
            }
            report(error);
            startPolling();
            if (!(error instanceof MultiplayerApiError && error.status === 403)) {
                scheduleReconnect();
            }
            return;
        }
        if (isClosed()) {
            return;
        }
        if (negotiated.fallback && negotiated.fallback.suggested_interval_ms && !options.poll_interval_ms) {
            baseInterval = negotiated.fallback.suggested_interval_ms;
        }
        if (!negotiated.configured || !negotiated.url) {
            startPolling();
            return;
        }

        const ws = new WS(negotiated.url, negotiated.subprotocol || 'json.webpubsub.azure.v1');
        socket = ws;
        ws.onopen = () => {
            if (socket !== ws) {
                return;
            }
            reconnectAttempt = 0;
            setMode('realtime');
            if (pollTimer) {
                clearTimeout(pollTimer);
                pollTimer = null;
            }
            catchUp().catch(report);
            const expires = Date.parse(negotiated.expires_at || '');
            if (!isNaN(expires)) {
                if (renewTimer) {
                    clearTimeout(renewTimer);
                }
                renewTimer = setTimeout(() => {
                    renewTimer = null;
                    const old = socket;
                    socket = null;
                    try { old && old.close(); } catch (e) { /* ignore */ }
                    openRealtime().catch(report);
                }, Math.max(5000, expires - Date.now() - 60000));
            }
        };
        ws.onmessage = (message: any) => {
            let frame: any;
            try {
                frame = typeof message.data === 'string' ? JSON.parse(message.data) : message.data;
            } catch (e) {
                return;
            }
            if (!frame || frame.type !== 'message' || frame.data === undefined) {
                return;
            }
            let event = frame.data;
            if (typeof event === 'string') {
                try { event = JSON.parse(event); } catch (e) { return; }
            }
            if (event && typeof event.sequence === 'number' && event.lobby_id && event.sequence > lastSequence + 1) {
                // Gap: fetch what we missed; the pushed event is included.
                catchUp().catch(report);
                return;
            }
            deliver(event);
        };
        ws.onclose = () => {
            if (socket !== ws) {
                return;
            }
            socket = null;
            if (mode === 'closed') {
                return;
            }
            startPolling();
            scheduleReconnect();
        };
        ws.onerror = () => {
            // onclose follows.
        };
    };

    const close = () => {
        setMode('closed');
        [pollTimer, reconnectTimer, renewTimer].forEach((t) => t && clearTimeout(t));
        pollTimer = reconnectTimer = renewTimer = null;
        if (socket) {
            const old = socket;
            socket = null;
            try { old.close(); } catch (e) { /* ignore */ }
        }
    };

    const stream: MultiplayerLobbyEventStream = {
        get mode() { return mode; },
        get lastSequence() { return lastSequence; },
        close,
    };

    return openRealtime().then(() => stream, (error) => {
        report(error);
        startPolling();
        return stream;
    });
}

// ----- lobby heartbeat with host fencing -----------------------------------

export interface MultiplayerLobbyHeartbeatOptions {
    title_id: string;
    lobby_id: string;
    asHost?: boolean;
    hostEpoch?: number;
    onStatus?: (status: any) => void;
    /** You sent as_host but a newer host exists: stop acting as host now. */
    onStepDown?: (status: any) => void;
    onError?: (error: unknown) => void;
}

export interface MultiplayerLobbyHeartbeat {
    stop(): void;
    setHost(asHost: boolean, hostEpoch?: number): void;
    beat(): Promise<any>;
}

export function startLobbyHeartbeat(ctx: MultiplayerRuntimeContext, options: MultiplayerLobbyHeartbeatOptions): MultiplayerLobbyHeartbeat {
    let asHost = !!options.asHost;
    let hostEpoch = options.hostEpoch;
    let timer: any = null;
    let stopped = false;

    const schedule = (ms: number) => {
        if (!stopped) {
            timer = setTimeout(() => { beat().catch(() => undefined); }, ms);
        }
    };

    const beat = async () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
        try {
            const result = await mpCall(ctx, 'POST', `/titles/${options.title_id}/multiplayer/lobbies/${options.lobby_id}/heartbeat`, {
                body: { as_host: asHost, ...(asHost && typeof hostEpoch === 'number' ? { host_epoch: hostEpoch } : {}) },
            });
            const status = result.body.data;
            if (stopped) {
                return status;
            }
            if (status.step_down) {
                asHost = false;
                options.onStepDown && options.onStepDown(status);
            } else if (status.you_are_host) {
                hostEpoch = status.host_epoch;
            }
            options.onStatus && options.onStatus(status);
            if (status.state !== 'closed') {
                schedule(status.next_heartbeat_ms || 3000);
            }
            return status;
        } catch (error) {
            options.onError && options.onError(error);
            if (error instanceof MultiplayerApiError && (error.status === 403 || error.status === 404)) {
                stopped = true;
                throw error;
            }
            schedule(error instanceof MultiplayerApiError && error.retry_after ? error.retry_after * 1000 : 3000);
            throw error;
        }
    };

    schedule(0);

    return {
        stop() {
            stopped = true;
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
        },
        setHost(nextAsHost: boolean, nextEpoch?: number) {
            asHost = nextAsHost;
            if (typeof nextEpoch === 'number') {
                hostEpoch = nextEpoch;
            }
        },
        beat,
    };
}

// ----- WebRTC peer connection -----------------------------------------------

export interface MultiplayerIceServersData {
    ice_servers: RTCIceServer[];
    ice_transport_policy: RTCIceTransportPolicy;
    ttl_seconds: number;
    expires_at: string;
    refresh_at: string;
    relay_available: boolean;
    relay_unavailable_reason: string | null;
    providers: string[];
    player_id: string;
}

export interface MultiplayerPeerConnectionOptions {
    title_id: string;
    lobby_id?: string;
    peer_player_id?: string;
    onReason?: (reason: MultiplayerDisconnectReason, detail: { relay_unavailable_reason: string | null }) => void;
    onIceRefresh?: (ice: MultiplayerIceServersData) => void;
    onError?: (error: unknown) => void;
    rtcConfig?: RTCConfiguration;
    RTCPeerConnectionImpl?: any;
}

export interface MultiplayerConnectivityReport {
    peer_player_id?: string;
    outcome: 'direct' | 'relay' | 'failed';
    local_candidate_type?: string;
    remote_candidate_type?: string;
    relay_protocol?: string;
    rtt_ms?: number;
    relay_bytes?: number;
    reason?: string;
}

export interface MultiplayerPeerConnection {
    pc: RTCPeerConnection;
    readonly ice: MultiplayerIceServersData;
    refreshIce(): Promise<void>;
    connectivityReport(): Promise<MultiplayerConnectivityReport>;
    close(): void;
}

export async function fetchIceServers(ctx: MultiplayerRuntimeContext, title_id: string, lobby_id?: string): Promise<MultiplayerIceServersData> {
    const result = await mpCall(ctx, 'POST', `/titles/${title_id}/multiplayer/ice-servers`, { body: lobby_id ? { lobby_id } : {} });
    return result.body.data;
}

export async function createPeerConnection(ctx: MultiplayerRuntimeContext, options: MultiplayerPeerConnectionOptions): Promise<MultiplayerPeerConnection> {
    const PC = options.RTCPeerConnectionImpl || (globalThis as any).RTCPeerConnection;
    if (!PC) {
        throw new Error('RTCPeerConnection is not available in this runtime.');
    }
    let ice = await fetchIceServers(ctx, options.title_id, options.lobby_id);
    const pc: RTCPeerConnection = new PC({ ...(options.rtcConfig || {}), iceServers: ice.ice_servers, iceTransportPolicy: ice.ice_transport_policy });
    let timer: any = null;
    let closed = false;
    let reported = false;

    const scheduleRefresh = () => {
        if (closed) {
            return;
        }
        const at = Date.parse(ice.refresh_at || ice.expires_at);
        const delay = Math.max(30000, (isNaN(at) ? Date.now() + 3600000 : at) - Date.now());
        timer = setTimeout(() => { refreshIce().catch((error) => options.onError && options.onError(error)); }, delay);
    };

    const refreshIce = async () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
        ice = await fetchIceServers(ctx, options.title_id, options.lobby_id);
        if (closed) {
            return;
        }
        const current = typeof pc.getConfiguration === 'function' ? pc.getConfiguration() : {};
        pc.setConfiguration({ ...current, iceServers: ice.ice_servers, iceTransportPolicy: ice.ice_transport_policy });
        if (typeof (pc as any).restartIce === 'function' && pc.connectionState !== 'new') {
            (pc as any).restartIce();
        }
        options.onIceRefresh && options.onIceRefresh(ice);
        scheduleRefresh();
    };

    const failReason = (): MultiplayerDisconnectReason => (ice.relay_available ? 'peer_unreachable' : 'relay_unavailable');

    const previous = (pc as any).onconnectionstatechange;
    (pc as any).onconnectionstatechange = (event: any) => {
        if (typeof previous === 'function') {
            previous.call(pc, event);
        }
        if (pc.connectionState === 'failed' && !reported) {
            reported = true;
            options.onReason && options.onReason(failReason(), { relay_unavailable_reason: ice.relay_unavailable_reason });
        } else if (pc.connectionState === 'connected') {
            reported = false;
        }
    };

    const connectivityReport = async (): Promise<MultiplayerConnectivityReport> => {
        const base: MultiplayerConnectivityReport = { outcome: 'failed', ...(options.peer_player_id ? { peer_player_id: options.peer_player_id } : {}) };
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            return { ...base, reason: pc.connectionState === 'failed' ? failReason() : 'closed' };
        }
        if (typeof pc.getStats !== 'function') {
            return { ...base, reason: 'timeout' };
        }
        const stats: any[] = [];
        (await pc.getStats()).forEach((value: any) => stats.push(value));
        const byId = (id: string) => stats.find((s) => s.id === id);
        const transport = stats.find((s) => s.type === 'transport' && s.selectedCandidatePairId);
        const pair = (transport && byId(transport.selectedCandidatePairId))
            || stats.find((s) => s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected));
        if (!pair) {
            return { ...base, reason: 'timeout' };
        }
        const local = byId(pair.localCandidateId) || {};
        const remote = byId(pair.remoteCandidateId) || {};
        const relayed = local.candidateType === 'relay' || remote.candidateType === 'relay';
        const report: MultiplayerConnectivityReport = { ...base, outcome: relayed ? 'relay' : 'direct' };
        if (local.candidateType) report.local_candidate_type = local.candidateType;
        if (remote.candidateType) report.remote_candidate_type = remote.candidateType;
        if (relayed && local.relayProtocol) report.relay_protocol = local.relayProtocol;
        if (typeof pair.currentRoundTripTime === 'number') report.rtt_ms = Math.round(pair.currentRoundTripTime * 1000);
        if (relayed) report.relay_bytes = (pair.bytesSent || 0) + (pair.bytesReceived || 0);
        return report;
    };

    scheduleRefresh();

    return {
        pc,
        get ice() { return ice; },
        refreshIce,
        connectivityReport,
        close() {
            closed = true;
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
            try { pc.close(); } catch (e) { /* ignore */ }
        },
    };
}
