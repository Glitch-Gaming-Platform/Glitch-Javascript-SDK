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
export declare const PLAYER_TOKEN_HEADER = "X-Glitch-Player-Token";
export declare const REFRESH_PROOF_PREFIX = "glitch-pst-refresh:";
export declare const PEER_PROOF_PREFIX = "glitch-pst-proof:";
export type MultiplayerDisconnectReason = 'peer_unreachable' | 'relay_unavailable' | 'host_lost' | 'migrating';
export declare const MULTIPLAYER_DISCONNECT_REASONS: MultiplayerDisconnectReason[];
export interface MultiplayerRuntimeContext {
    getToken(): string | null;
    setToken(token: string | null): void;
}
export declare class MultiplayerApiError extends Error {
    status: number;
    error_code: string | null;
    retry_after: number | null;
    body: any;
    constructor(status: number, body: any);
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
export declare function mpCall(ctx: MultiplayerRuntimeContext, method: string, path: string, options?: CallOptions): Promise<CallResult>;
export declare function base64UrlEncode(bytes: Uint8Array): string;
export declare function base64UrlDecode(value: string): Uint8Array;
/** Decodes a JWT payload without verifying it (to read jti/exp of your own token). */
export declare function decodeJwtPayload(token: string): Record<string, any>;
export interface MultiplayerProofKey {
    alg: 'Ed25519' | 'ES256';
    privateKey: CryptoKey;
    publicJwk: Record<string, string>;
}
/**
 * Generates the proof-of-possession key pair. The private key is
 * non-extractable; only the public JWK is ever sent to Glitch.
 */
export declare function generateProofKey(): Promise<MultiplayerProofKey>;
/** base64url signature (Ed25519, or P-256 raw r||s as WebCrypto returns it). */
export declare function signWithProofKey(key: MultiplayerProofKey, message: string): Promise<string>;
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
    onToken?: (token: {
        player_id: string;
        expires_at: string;
        kind: string;
    }) => void;
    onError?: (error: unknown) => void;
}
export declare class MultiplayerPlayerSession {
    private ctx;
    private options;
    playerId: string | null;
    kind: string | null;
    expiresAt: string | null;
    private key;
    private timer;
    private stopped;
    constructor(ctx: MultiplayerRuntimeContext, options: MultiplayerPlayerSessionOptions);
    get token(): string | null;
    private storageKey;
    private storage;
    /** Issues a PST (guest or account), installs it, and schedules refresh. */
    start(): Promise<this>;
    /** Refreshes the PST with a proof signed by this session's key. */
    refresh(): Promise<void>;
    /** Answers a peer's nonce challenge: send both values to the peer. */
    proveIdentity(nonce: string): Promise<{
        player_token: string;
        proof: string;
    }>;
    stop(): void;
    private install;
}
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
export declare function verifyPeerIdentity(ctx: MultiplayerRuntimeContext, args: {
    title_id: string;
    player_token: string;
    nonce: string;
    proof?: string;
    offline?: boolean;
}): Promise<MultiplayerPeerVerification>;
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
export declare function connectLobbyEvents(ctx: MultiplayerRuntimeContext, options: MultiplayerLobbyEventsOptions): Promise<MultiplayerLobbyEventStream>;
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
export declare function startLobbyHeartbeat(ctx: MultiplayerRuntimeContext, options: MultiplayerLobbyHeartbeatOptions): MultiplayerLobbyHeartbeat;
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
    onReason?: (reason: MultiplayerDisconnectReason, detail: {
        relay_unavailable_reason: string | null;
    }) => void;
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
export declare function fetchIceServers(ctx: MultiplayerRuntimeContext, title_id: string, lobby_id?: string): Promise<MultiplayerIceServersData>;
export declare function createPeerConnection(ctx: MultiplayerRuntimeContext, options: MultiplayerPeerConnectionOptions): Promise<MultiplayerPeerConnection>;
export {};
