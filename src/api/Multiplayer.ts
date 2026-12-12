import MultiplayerRoute from "../routes/MultiplayerRoute";
import Requests from "../util/Requests";
import Response from "../util/Response";
import { AxiosPromise } from "axios";
import Route from "../routes/interface";
import {
    MULTIPLAYER_DISCONNECT_REASONS,
    MultiplayerDisconnectReason,
    MultiplayerIceServersData,
    MultiplayerLobbyEventEnvelope,
    MultiplayerLobbyEventStream,
    MultiplayerLobbyEventsOptions,
    MultiplayerLobbyHeartbeat,
    MultiplayerLobbyHeartbeatOptions,
    MultiplayerPeerConnection,
    MultiplayerPeerConnectionOptions,
    MultiplayerPeerVerification,
    MultiplayerPlayerSession,
    MultiplayerPlayerSessionOptions,
    MultiplayerRuntimeContext,
    PLAYER_TOKEN_HEADER,
    connectLobbyEvents,
    createPeerConnection,
    startLobbyHeartbeat,
    verifyPeerIdentity,
} from "../util/MultiplayerRuntime";

export {
    MultiplayerApiError,
    MultiplayerPlayerSession,
} from "../util/MultiplayerRuntime";
export type {
    MultiplayerConnectivityReport,
    MultiplayerDisconnectReason,
    MultiplayerIceServersData,
    MultiplayerLobbyEventEnvelope,
    MultiplayerLobbyEventStream,
    MultiplayerLobbyHeartbeat,
    MultiplayerPeerConnection,
    MultiplayerPeerVerification,
} from "../util/MultiplayerRuntime";

export type MultiplayerLobbyType = 'public' | 'invisible' | 'friends_only' | 'private';
export type MultiplayerLobbyState = 'waiting' | 'ready' | 'in_game' | 'closed';
export type MultiplayerLobbyMemberStatus = 'joined' | 'left' | 'disconnected' | 'kicked' | 'banned';
export type MultiplayerLobbyMessageType = 'chat' | 'binary' | 'system' | 'ready' | 'invite' | 'kick' | 'voice';
export type MultiplayerServerType = 'dedicated' | 'listen' | 'relay';
export type MultiplayerServerStatus = 'active' | 'available' | 'draining' | 'offline';
export type MultiplayerTransport = 'udp' | 'tcp' | 'webrtc' | 'relay';
export type MultiplayerSessionState = 'reserved' | 'active' | 'released' | 'expired';
export type MultiplayerAuthTicketStatus = 'active' | 'consumed' | 'revoked' | 'expired';
export type MultiplayerFavoriteKind = 'favorite' | 'history';
export type MultiplayerVoiceProvider = 'glitch_relay' | 'external';
export type MultiplayerVoiceTopology = 'lobby' | 'server' | 'party' | 'proximity';
export type MultiplayerVoiceState = 'active' | 'closed';
export type MultiplayerVoiceCodec = 'opus' | 'pcm16' | 'aac';
export type MultiplayerVoiceParticipantStatus = 'joined' | 'left' | 'muted' | 'kicked';
export type MultiplayerVoicePacketType = 'audio' | 'speaking' | 'mute_state' | 'offer' | 'answer' | 'ice' | 'control';

export type MultiplayerMetadata = Record<string, any>;

export interface MultiplayerLobbyMember {
    id: string;
    lobby_id: string;
    player_id: string;
    user_id?: string | null;
    display_name?: string | null;
    status: MultiplayerLobbyMemberStatus;
    ready: boolean;
    member_data: MultiplayerMetadata;
    joined_at?: string | null;
    last_seen_at?: string | null;
    left_at?: string | null;
    connection_state?: string | null;
    last_heartbeat_at?: string | null;
    reachability_score?: number | null;
}

export interface MultiplayerServer {
    id: string;
    title_id: string;
    name: string;
    server_type: MultiplayerServerType;
    status: MultiplayerServerStatus;
    region?: string | null;
    build_version?: string | null;
    host?: string | null;
    game_port?: number | null;
    query_port?: number | null;
    transport: MultiplayerTransport;
    connection_uri?: string | null;
    max_players: number;
    current_players: number;
    bot_players: number;
    secure: boolean;
    password_protected: boolean;
    private: boolean;
    tags: string[];
    rules: MultiplayerMetadata;
    metadata: MultiplayerMetadata;
    last_heartbeat_at?: string | null;
    expires_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerLobby {
    id: string;
    title_id: string;
    server_id?: string | null;
    owner_player_id: string;
    owner_user_id?: string | null;
    lobby_type: MultiplayerLobbyType;
    state: MultiplayerLobbyState;
    joinable: boolean;
    max_members: number;
    member_count: number;
    region?: string | null;
    game_mode?: string | null;
    map_name?: string | null;
    skill_band?: number | null;
    metadata: MultiplayerMetadata;
    last_activity_at?: string | null;
    expires_at?: string | null;
    /** Increments on every host change; send it on owner-only calls. */
    host_epoch?: number;
    event_sequence?: number;
    host_migrated_at?: string | null;
    ended_reason?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    members?: MultiplayerLobbyMember[];
    server?: MultiplayerServer | null;
}

export interface MultiplayerLobbyMessage {
    id: string;
    lobby_id: string;
    player_id: string;
    user_id?: string | null;
    message_type: MultiplayerLobbyMessageType;
    payload: MultiplayerMetadata;
    sequence: number;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerSession {
    id: string;
    title_id: string;
    server_id?: string | null;
    lobby_id?: string | null;
    player_id: string;
    user_id?: string | null;
    state: MultiplayerSessionState;
    connection_payload: MultiplayerMetadata;
    last_heartbeat_at?: string | null;
    expires_at?: string | null;
    started_at?: string | null;
    ended_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerAuthTicket {
    id: string;
    title_id: string;
    player_id: string;
    user_id?: string | null;
    remote_identity?: string | null;
    status: MultiplayerAuthTicketStatus;
    issued_at?: string | null;
    expires_at?: string | null;
    consumed_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerServerFavorite {
    id: string;
    title_id: string;
    server_id?: string | null;
    user_id?: string | null;
    player_id: string;
    kind: MultiplayerFavoriteKind;
    name?: string | null;
    host?: string | null;
    game_port?: number | null;
    query_port?: number | null;
    metadata: MultiplayerMetadata;
    last_played_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerVoiceParticipant {
    id: string;
    voice_room_id: string;
    player_id: string;
    user_id?: string | null;
    display_name?: string | null;
    status: MultiplayerVoiceParticipantStatus;
    muted: boolean;
    deafened: boolean;
    speaking: boolean;
    last_sequence: number;
    metadata: MultiplayerMetadata;
    joined_at?: string | null;
    last_heartbeat_at?: string | null;
    left_at?: string | null;
    expires_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerVoiceRoom {
    id: string;
    title_id: string;
    lobby_id?: string | null;
    server_id?: string | null;
    owner_player_id: string;
    owner_user_id?: string | null;
    provider: MultiplayerVoiceProvider;
    topology: MultiplayerVoiceTopology;
    state: MultiplayerVoiceState;
    region?: string | null;
    codec: MultiplayerVoiceCodec;
    sample_rate: number;
    bitrate: number;
    frame_duration_ms: 10 | 20 | 40 | 60;
    channels: 1 | 2;
    max_participants: number;
    participant_count: number;
    recording_allowed: boolean;
    moderation_enabled: boolean;
    connection_config: MultiplayerMetadata;
    metadata: MultiplayerMetadata;
    last_activity_at?: string | null;
    expires_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    participants?: MultiplayerVoiceParticipant[];
}

export interface MultiplayerVoicePacket {
    id: string;
    voice_room_id: string;
    participant_id?: string | null;
    player_id: string;
    packet_type: MultiplayerVoicePacketType;
    payload: string;
    sequence: number;
    duration_ms?: number | null;
    sent_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MultiplayerLobbySearchParams {
    region?: string;
    game_mode?: string;
    map_name?: string;
    lobby_type?: MultiplayerLobbyType;
    skill_band?: number;
    limit?: number;
}

export interface MultiplayerCreateLobbyRequest {
    player_id?: string;
    display_name?: string;
    member_data?: MultiplayerMetadata;
    lobby_type?: MultiplayerLobbyType;
    state?: MultiplayerLobbyState;
    joinable?: boolean;
    max_members?: number;
    region?: string;
    game_mode?: string;
    map_name?: string;
    skill_band?: number;
    metadata?: MultiplayerMetadata;
    expires_at?: string;
}

export interface MultiplayerJoinLobbyRequest {
    player_id?: string;
    display_name?: string;
    ready?: boolean;
    member_data?: MultiplayerMetadata;
}

export interface MultiplayerLeaveLobbyRequest {
    player_id?: string;
}

export interface MultiplayerUpdateLobbyRequest {
    player_id?: string;
    /** Your host_epoch; stale values get 409 stale_host_epoch. */
    host_epoch?: number;
    lobby_type?: MultiplayerLobbyType;
    state?: MultiplayerLobbyState;
    joinable?: boolean;
    max_members?: number;
    region?: string;
    game_mode?: string;
    map_name?: string;
    skill_band?: number;
    metadata?: MultiplayerMetadata;
    expires_at?: string;
}

export interface MultiplayerSetLobbyServerRequest {
    player_id?: string;
    host_epoch?: number;
    server_id: string;
    state?: MultiplayerLobbyState;
    joinable?: boolean;
}

export interface MultiplayerLobbyMessagesParams {
    after_sequence?: number;
    limit?: number;
}

export interface MultiplayerSendLobbyMessageRequest {
    player_id?: string;
    message_type?: MultiplayerLobbyMessageType;
    payload: MultiplayerMetadata;
}

export interface MultiplayerServerBrowserParams {
    region?: string;
    build_version?: string;
    transport?: MultiplayerTransport;
    status?: MultiplayerServerStatus;
    secure?: boolean;
    include_private?: boolean;
    limit?: number;
}

export interface MultiplayerRegisterServerRequest {
    name: string;
    server_type?: MultiplayerServerType;
    status?: MultiplayerServerStatus;
    region?: string;
    build_version?: string;
    host?: string;
    game_port?: number;
    query_port?: number;
    transport?: MultiplayerTransport;
    connection_uri?: string;
    max_players?: number;
    current_players?: number;
    bot_players?: number;
    secure?: boolean;
    password_protected?: boolean;
    private?: boolean;
    tags?: string[];
    rules?: MultiplayerMetadata;
    metadata?: MultiplayerMetadata;
    expires_at?: string;
}

export interface MultiplayerRegisterServerResponse {
    server: MultiplayerServer;
    server_token: string;
}

export interface MultiplayerServerHeartbeatRequest {
    server_token: string;
    status?: MultiplayerServerStatus;
    current_players?: number;
    bot_players?: number;
    rules?: MultiplayerMetadata;
    metadata?: MultiplayerMetadata;
}

export interface MultiplayerReserveServerRequest {
    player_id?: string;
    lobby_id?: string;
    ttl_minutes?: number;
}

export interface MultiplayerReserveServerResponse {
    session: MultiplayerSession;
    reservation_token: string;
}

export interface MultiplayerSessionHeartbeatRequest {
    reservation_token: string;
    state?: Extract<MultiplayerSessionState, 'reserved' | 'active'>;
    ttl_minutes?: number;
}

export interface MultiplayerSessionReleaseRequest {
    reservation_token: string;
}

export interface MultiplayerIssueAuthTicketRequest {
    player_id?: string;
    remote_identity?: string;
    ttl_minutes?: number;
}

export interface MultiplayerIssueAuthTicketResponse {
    ticket: MultiplayerAuthTicket;
    auth_ticket: string;
}

export interface MultiplayerValidateAuthTicketRequest {
    auth_ticket: string;
    remote_identity?: string;
    consume?: boolean;
}

export interface MultiplayerValidateAuthTicketForServerRequest extends MultiplayerValidateAuthTicketRequest {
    server_token: string;
}

export interface MultiplayerValidateAuthTicketResponse {
    valid: boolean;
    ticket: MultiplayerAuthTicket;
}

export interface MultiplayerFavoritesParams {
    player_id?: string;
    kind?: MultiplayerFavoriteKind;
}

export interface MultiplayerFavoriteRequest {
    player_id?: string;
    server_id?: string;
    kind?: MultiplayerFavoriteKind;
    name?: string;
    host?: string;
    game_port?: number;
    query_port?: number;
    metadata?: MultiplayerMetadata;
    last_played_at?: string;
}

export interface MultiplayerDeleteFavoriteParams {
    player_id?: string;
}

export interface MultiplayerDeleteFavoriteResponse {
    deleted: boolean;
}

export interface MultiplayerVoiceRoomListParams {
    lobby_id?: string;
    server_id?: string;
    provider?: MultiplayerVoiceProvider;
    topology?: MultiplayerVoiceTopology;
    state?: MultiplayerVoiceState;
    region?: string;
    limit?: number;
}

export interface MultiplayerCreateVoiceRoomRequest {
    player_id?: string;
    display_name?: string;
    lobby_id?: string;
    server_id?: string;
    provider?: MultiplayerVoiceProvider;
    topology?: MultiplayerVoiceTopology;
    state?: MultiplayerVoiceState;
    region?: string;
    codec?: MultiplayerVoiceCodec;
    sample_rate?: number;
    bitrate?: number;
    frame_duration_ms?: 10 | 20 | 40 | 60;
    channels?: 1 | 2;
    max_participants?: number;
    recording_allowed?: boolean;
    moderation_enabled?: boolean;
    connection_config?: MultiplayerMetadata;
    metadata?: MultiplayerMetadata;
    ttl_minutes?: number;
    expires_at?: string;
}

export interface MultiplayerUpdateVoiceRoomRequest {
    player_id?: string;
    state?: MultiplayerVoiceState;
    max_participants?: number;
    recording_allowed?: boolean;
    moderation_enabled?: boolean;
    connection_config?: MultiplayerMetadata;
    metadata?: MultiplayerMetadata;
    expires_at?: string;
}

export interface MultiplayerJoinVoiceRoomRequest {
    player_id?: string;
    display_name?: string;
    metadata?: MultiplayerMetadata;
    ttl_minutes?: number;
}

export interface MultiplayerVoiceRoomTokenResponse {
    voice_room: MultiplayerVoiceRoom;
    participant: MultiplayerVoiceParticipant;
    voice_token: string;
    /** This participant's own STUN/TURN servers (SDK 5.3.0+). */
    ice_servers?: RTCIceServer[];
    ice?: MultiplayerIceServersData;
}

export interface MultiplayerVoiceHeartbeatRequest {
    voice_token: string;
    muted?: boolean;
    deafened?: boolean;
    speaking?: boolean;
    last_sequence?: number;
    ttl_minutes?: number;
}

export interface MultiplayerVoiceLeaveRequest {
    voice_token: string;
}

export interface MultiplayerVoicePacketRequest {
    voice_token: string;
    packet_type?: MultiplayerVoicePacketType;
    payload: string;
    duration_ms?: number;
}

export interface MultiplayerVoicePollRequest {
    voice_token: string;
    after_sequence?: number;
    limit?: number;
    exclude_self?: boolean;
}

// ---------------------------------------------------------------------------
// MMO world layer: realms (shards), zones, instances, presence, matchmaking,
// trust/moderation bans, and real-time negotiate.
// ---------------------------------------------------------------------------

export type MultiplayerRealmStatus = 'active' | 'locked' | 'maintenance' | 'full' | 'offline';
export type MultiplayerZoneType = 'overworld' | 'city' | 'dungeon' | 'raid' | 'arena' | 'instanced';
export type MultiplayerInstanceKind = 'persistent' | 'dynamic' | 'dungeon' | 'raid' | 'arena';
export type MultiplayerInstanceState = 'provisioning' | 'active' | 'draining' | 'closed';
export type MultiplayerPresenceStatus = 'online' | 'in_queue' | 'in_world' | 'away' | 'offline';
export type MultiplayerMatchmakingStatus = 'queued' | 'matched' | 'canceled' | 'expired' | 'timed_out';
export type MultiplayerBanScope = 'title' | 'realm' | 'lobby' | 'server' | 'voice';
export type MultiplayerBanSource = 'manual' | 'report' | 'anticheat' | 'automated';
export type MultiplayerRealtimeScopeType = 'lobby' | 'voice' | 'zone' | 'instance';

/** A persistent world copy (shard). */
export interface MultiplayerRealm {
    id: string;
    title_id: string;
    name: string;
    slug?: string | null;
    region?: string | null;
    status: MultiplayerRealmStatus;
    population_cap: number;
    current_population: number;
    recommended: boolean;
    ruleset: MultiplayerMetadata;
    metadata: MultiplayerMetadata;
    last_activity_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

/** A named area within a realm (map/continent/dungeon template). */
export interface MultiplayerZone {
    id: string;
    title_id: string;
    realm_id: string;
    zone_key: string;
    display_name: string;
    zone_type: MultiplayerZoneType;
    is_instanced: boolean;
    max_players_per_instance: number;
    min_instances: number;
    grid_cell_size: number;
    coordinates_bounds: MultiplayerMetadata;
    metadata: MultiplayerMetadata;
    created_at?: string | null;
    updated_at?: string | null;
}

/** A runtime copy of a zone, optionally bound to a game server. */
export interface MultiplayerInstance {
    id: string;
    title_id: string;
    realm_id: string;
    zone_id: string;
    server_id?: string | null;
    instance_kind: MultiplayerInstanceKind;
    state: MultiplayerInstanceState;
    layer: number;
    difficulty?: string | null;
    max_players: number;
    current_players: number;
    metadata: MultiplayerMetadata;
    last_heartbeat_at?: string | null;
    expires_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    server?: MultiplayerServer | null;
}

/** Authoritative location of a player. */
export interface MultiplayerPresence {
    id: string;
    title_id: string;
    player_id: string;
    user_id?: string | null;
    realm_id?: string | null;
    zone_id?: string | null;
    instance_id?: string | null;
    party_id?: string | null;
    display_name?: string | null;
    status: MultiplayerPresenceStatus;
    rich_status?: string | null;
    pos_x?: number | null;
    pos_y?: number | null;
    pos_z?: number | null;
    heading?: number | null;
    grid_cell?: string | null;
    metadata: MultiplayerMetadata;
    last_heartbeat_at?: string | null;
    expires_at?: string | null;
}

export interface MultiplayerMatchmakingTicket {
    id: string;
    title_id: string;
    queue: string;
    player_id: string;
    user_id?: string | null;
    party: string[];
    attributes: MultiplayerMetadata;
    skill?: number | null;
    region?: string | null;
    status: MultiplayerMatchmakingStatus;
    match_id?: string | null;
    assignment?: MultiplayerMetadata | null;
    queued_at?: string | null;
    matched_at?: string | null;
    expires_at?: string | null;
}

export interface MultiplayerBan {
    id: string;
    title_id: string;
    scope: MultiplayerBanScope;
    scope_id?: string | null;
    player_id: string;
    user_id?: string | null;
    issued_by?: string | null;
    source: MultiplayerBanSource;
    reason?: string | null;
    metadata: MultiplayerMetadata;
    expires_at?: string | null;
}

export interface MultiplayerRealmListParams {
    region?: string;
    status?: MultiplayerRealmStatus;
    recommended?: boolean;
    limit?: number;
}

export interface MultiplayerCreateRealmRequest {
    name: string;
    slug?: string;
    region?: string;
    status?: MultiplayerRealmStatus;
    population_cap?: number;
    recommended?: boolean;
    ruleset?: MultiplayerMetadata;
    metadata?: MultiplayerMetadata;
}

export interface MultiplayerUpdateRealmRequest extends Partial<MultiplayerCreateRealmRequest> {}

export interface MultiplayerZoneListParams {
    zone_type?: MultiplayerZoneType;
    limit?: number;
}

export interface MultiplayerCreateZoneRequest {
    zone_key: string;
    display_name: string;
    zone_type?: MultiplayerZoneType;
    is_instanced?: boolean;
    max_players_per_instance?: number;
    min_instances?: number;
    grid_cell_size?: number;
    coordinates_bounds?: MultiplayerMetadata;
    metadata?: MultiplayerMetadata;
}

export interface MultiplayerInstanceListParams {
    state?: MultiplayerInstanceState;
    limit?: number;
}

export interface MultiplayerEnterZoneRequest {
    player_id?: string;
    realm_id: string;
    zone_id: string;
    server_id?: string;
    party_id?: string;
    instance_kind?: MultiplayerInstanceKind;
    difficulty?: string;
    display_name?: string;
    rich_status?: string;
    pos_x?: number;
    pos_y?: number;
    pos_z?: number;
    heading?: number;
    metadata?: MultiplayerMetadata;
    instance_metadata?: MultiplayerMetadata;
    ttl_minutes?: number;
}

export interface MultiplayerEnterZoneResponse {
    instance: MultiplayerInstance;
    presence: MultiplayerPresence;
}

export interface MultiplayerUpdatePresenceRequest {
    player_id?: string;
    status?: MultiplayerPresenceStatus;
    rich_status?: string;
    pos_x?: number;
    pos_y?: number;
    pos_z?: number;
    heading?: number;
    ttl_minutes?: number;
}

export interface MultiplayerLeaveWorldRequest {
    player_id?: string;
}

export interface MultiplayerInstancePresenceParams {
    grid_cell?: string;
    radius?: number;
    limit?: number;
}

export interface MultiplayerEnqueueTicketRequest {
    player_id?: string;
    queue: string;
    party?: string[];
    attributes?: MultiplayerMetadata;
    skill?: number;
    region?: string;
    ttl_seconds?: number;
}

export interface MultiplayerCancelTicketParams {
    player_id?: string;
}

export interface MultiplayerBanListParams {
    scope?: MultiplayerBanScope;
    player_id?: string;
    source?: MultiplayerBanSource;
    active_only?: boolean;
    limit?: number;
}

export interface MultiplayerCreateBanRequest {
    player_id: string;
    scope?: MultiplayerBanScope;
    scope_id?: string;
    user_id?: string;
    source?: MultiplayerBanSource;
    reason?: string;
    metadata?: MultiplayerMetadata;
    expires_at?: string;
}

export interface MultiplayerDeleteBanResponse {
    deleted: boolean;
}

export interface MultiplayerRealtimeScope {
    type: MultiplayerRealtimeScopeType;
    id: string;
}

export interface MultiplayerRealtimeNegotiateRequest {
    player_id?: string;
    scopes?: MultiplayerRealtimeScope[];
}

export interface MultiplayerRealtimeNegotiateResponse {
    protocol: string;
    url: string | null;
    configured: boolean;
    groups: string[];
    access_token: string | null;
    expires_at: string | null;
    subprotocol?: string;
    player_id?: string;
    identity?: 'verified' | 'unverified';
    send_groups?: string[];
    group_map?: Record<string, string>;
    max_message_bytes?: number;
    fallback?: { mode: 'polling'; suggested_interval_ms: number; [key: string]: any };
}

/**
 * Steam-style multiplayer APIs for Glitch titles.
 *
 * The multiplayer surface is split into three groups:
 * lobby coordination, voice coordination, server browser/reservations, and short-lived auth tickets.
 * User JWTs can infer the player from the authenticated user. Title-token clients
 * and game clients without a Glitch user session should pass a stable `player_id`.
 * Dedicated servers use `server_token` on heartbeat and server-side ticket validation
 * so they do not need to hold a user JWT or title token.
 *
 * These endpoints are intentionally database-agnostic from the SDK's point of view:
 * callers work with public identifiers, metadata objects, and lifecycle events,
 * while the backend owns how those records are stored.
 */
// ----- Verified identity, realtime, ICE/TURN, host migration (SDK 5.3.0) -----

export type MultiplayerIdentityMode = 'legacy' | 'verified_preferred' | 'verified_required';

export interface MultiplayerPublicJwk {
    kty: 'OKP' | 'EC';
    crv: 'Ed25519' | 'P-256';
    x: string;
    y?: string;
}

export interface MultiplayerPlayerTokenResponse {
    player_id: string;
    kind: 'guest' | 'account';
    player_token: string;
    token_type: 'PST';
    expires_at: string;
    expires_in: number;
    refresh_before: string;
    header: string;
    jwks_url: string;
    guest_secret?: string;
    linked_player_id?: string | null;
}

export interface MultiplayerGuestIdentityRequest {
    install_id: string;
    public_jwk: MultiplayerPublicJwk;
    guest_secret?: string;
    display_name?: string;
}

export interface MultiplayerAccountIdentityRequest {
    public_jwk: MultiplayerPublicJwk;
    link_guest?: { install_id: string; guest_secret: string };
}

export interface MultiplayerIdentityHandoffRequest {
    return_origin: string;
    nonce: string;
}

export interface MultiplayerIdentityClaimRequest {
    claim_code: string;
    nonce: string;
    return_origin: string;
    public_jwk: MultiplayerPublicJwk;
}

export interface MultiplayerRefreshPlayerTokenRequest {
    proof: string;
    public_jwk?: MultiplayerPublicJwk;
}

export interface MultiplayerVerifyPlayerTokenRequest {
    player_token: string;
    nonce: string;
    proof?: string;
}

export interface MultiplayerLobbyHeartbeatRequest {
    as_host?: boolean;
    host_epoch?: number;
    player_id?: string;
}

export interface MultiplayerLobbyHeartbeatStatus {
    lobby_id: string;
    state: MultiplayerLobbyState;
    ended_reason?: string | null;
    host_epoch: number;
    owner_player_id: string;
    you_are_host: boolean;
    step_down: boolean;
    event_sequence: number;
    host_loss_seconds: number;
    next_heartbeat_ms: number;
    members: Array<{ player_id: string; present: boolean; connection_state?: string | null; reachability_score?: number | null }>;
}

export interface MultiplayerLobbyEventsParams {
    after_sequence?: number;
    limit?: number;
    player_id?: string;
}

export interface MultiplayerSnapshotUploadRequest {
    host_epoch: number;
    sequence: number;
    payload?: string;
    data?: any;
    content_type?: string;
    player_id?: string;
}

export interface MultiplayerSnapshot {
    id: string;
    lobby_id: string;
    host_epoch: number;
    sequence: number;
    size_bytes: number;
    checksum: string;
    content_type: string;
    created_by_player_id: string;
    created_at?: string | null;
    payload?: string;
    current_host_epoch?: number;
    owner_player_id?: string;
}

export interface MultiplayerConnectivityRequest {
    nat_type?: string;
    reports: Array<{
        peer_player_id?: string;
        outcome: 'direct' | 'relay' | 'failed';
        local_candidate_type?: 'host' | 'srflx' | 'prflx' | 'relay';
        remote_candidate_type?: 'host' | 'srflx' | 'prflx' | 'relay';
        relay_protocol?: 'udp' | 'tcp' | 'tls';
        rtt_ms?: number;
        relay_bytes?: number;
        reason?: 'peer_unreachable' | 'relay_unavailable' | 'host_lost' | 'migrating' | 'timeout' | 'closed';
    }>;
    player_id?: string;
}

export interface MultiplayerKickRequest {
    target_player_id: string;
    reason?: string;
    host_epoch?: number;
    player_id?: string;
}

export interface MultiplayerInviteRequest {
    target_player_id: string;
    message?: string;
    player_id?: string;
}

export interface MultiplayerSettings {
    identity_mode: MultiplayerIdentityMode;
    realtime_enabled: boolean;
    turn_enabled: boolean;
    ice_transport_policy: 'all' | 'relay';
    relay_quota_gb_per_month: number;
    host_loss_seconds: number;
    auto_host_migration: boolean;
    snapshot_max_bytes: number;
    title_requests_per_minute: number;
}

export interface MultiplayerCreatePlayerSessionOptions extends Omit<MultiplayerPlayerSessionOptions, 'title_id'> {
    title_id: string;
}

class Multiplayer {

    /**
     * Search joinable, non-expired lobbies for a title.
     *
     * Filters are exact-match except `skill_band`, which the backend can use for
     * near sorting. Default results exclude full, closed, unjoinable, and expired
     * lobbies. Lifecycle context: clients usually call this before `joinLobby`;
     * joins create a `lobby.joined` event on the backend.
     *
     * @param title_id Title UUID.
     * @param params Optional filters such as region, game mode, map, lobby type, skill band, and limit.
     * @example
     * Multiplayer.searchLobbies('title-uuid', {
     *   region: 'us-central',
     *   game_mode: 'ranked_duos',
     *   skill_band: 1840,
     *   limit: 25
     * });
     */
    public static searchLobbies<T = MultiplayerLobby[]>(title_id: string, params?: MultiplayerLobbySearchParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.searchLobbies, undefined, { title_id }, params);
    }

    /**
     * Create a lobby and insert the owner as the first joined member.
     *
     * Use this when matchmaking has no suitable lobby, when a player invites
     * friends, or when a party needs pre-game setup before server assignment.
     * Lifecycle events: `lobby.created`, then `lobby.joined` for the owner.
     *
     * @param title_id Title UUID.
     * @param data Lobby configuration and optional owner/member metadata.
     * @example
     * Multiplayer.createLobby('title-uuid', {
     *   player_id: 'steam:76561198000000000',
     *   display_name: 'CinderAce',
     *   lobby_type: 'public',
     *   max_members: 4,
     *   region: 'us-central',
     *   game_mode: 'ranked_duos',
     *   metadata: { playlist: 'ranked', allow_voice: true }
     * });
     */
    public static createLobby<T = MultiplayerLobby>(title_id: string, data: MultiplayerCreateLobbyRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.createLobby, data, { title_id });
    }

    /**
     * Retrieve a lobby with members and assigned server information when present.
     *
     * Call this after lobby lifecycle notifications such as `lobby.joined`,
     * `lobby.updated`, `lobby.owner_transferred`, or `lobby.server_assigned`.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     */
    public static showLobby<T = MultiplayerLobby>(title_id: string, lobby_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.showLobby, undefined, { title_id, lobby_id });
    }

    /**
     * Join a lobby or refresh an existing membership.
     *
     * This call is idempotent for a player already in the lobby and can update
     * display name, ready state, or member metadata. It returns 409 when the lobby
     * is full, closed, expired, or not joinable. Lifecycle event: `lobby.joined`.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     * @param data Player identity and optional member metadata.
     * @example
     * Multiplayer.joinLobby('title-uuid', 'lobby-uuid', {
     *   player_id: 'steam:76561198000000001',
     *   display_name: 'Nova',
     *   ready: false,
     *   member_data: { character: 'Ash', rank: 1799 }
     * });
     */
    public static joinLobby<T = MultiplayerLobbyMember>(title_id: string, lobby_id: string, data: MultiplayerJoinLobbyRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.joinLobby, data, { title_id, lobby_id });
    }

    /**
     * Leave a lobby.
     *
     * If the owner leaves, ownership transfers to the oldest remaining joined
     * member. If no members remain, the lobby closes. Lifecycle events:
     * `lobby.left`, optionally `lobby.owner_transferred` or `lobby.updated`.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     * @param data Optional player_id for title-token clients.
     */
    public static leaveLobby<T = MultiplayerLobbyMember | null>(title_id: string, lobby_id: string, data?: MultiplayerLeaveLobbyRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.leaveLobby, data, { title_id, lobby_id });
    }

    /**
     * Update lobby metadata, visibility, joinability, limits, or state.
     *
     * This is owner-only. `max_members` cannot be lower than the current member
     * count. Keep metadata low-frequency and mostly search/display oriented.
     * Lifecycle event: `lobby.updated`.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     * @param data Owner identity plus fields to update.
     */
    public static updateLobby<T = MultiplayerLobby>(title_id: string, lobby_id: string, data: MultiplayerUpdateLobbyRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.updateLobby, data, { title_id, lobby_id });
    }

    /**
     * Assign a registered game server to a lobby.
     *
     * This owner-only handoff mirrors Steam's SetLobbyGameServer flow. Clients
     * should react by reserving or connecting to the assigned server, then
     * optionally leaving the lobby. Lifecycle event: `lobby.server_assigned`.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     * @param data Server UUID and optional lobby state/joinability updates.
     */
    public static setLobbyServer<T = MultiplayerLobby>(title_id: string, lobby_id: string, data: MultiplayerSetLobbyServerRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.setLobbyServer, data, { title_id, lobby_id });
    }

    /**
     * List ordered low-bandwidth lobby messages.
     *
     * Use `after_sequence` to poll for messages missed during reconnects or after
     * a realtime `lobby.message_sent` event. This channel is for chat and control
     * messages, not gameplay, positional data, or voice streaming.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     * @param params Optional sequence cursor and limit.
     */
    public static listLobbyMessages<T = MultiplayerLobbyMessage[]>(title_id: string, lobby_id: string, params?: MultiplayerLobbyMessagesParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listLobbyMessages, undefined, { title_id, lobby_id }, params);
    }

    /**
     * Send a low-bandwidth message to all lobby members.
     *
     * Payloads are capped at 4KB by the backend. Use this for chat, ready signals,
     * invite/kick control messages, and owner-arbitrated choices. Lifecycle event:
     * `lobby.message_sent`.
     *
     * @param title_id Title UUID.
     * @param lobby_id Lobby UUID.
     * @param data Message type, sender identity, and JSON payload.
     * @example
     * Multiplayer.sendLobbyMessage('title-uuid', 'lobby-uuid', {
     *   player_id: 'steam:76561198000000000',
     *   message_type: 'ready',
     *   payload: { ready: true }
     * });
     */
    public static sendLobbyMessage<T = MultiplayerLobbyMessage>(title_id: string, lobby_id: string, data: MultiplayerSendLobbyMessageRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.sendLobbyMessage, data, { title_id, lobby_id });
    }

    /**
     * List active/non-expired voice rooms for a title.
     *
     * Rooms can be attached to a lobby, a server, a party, or a proximity group.
     * Use this to discover existing voice state before joining. Lifecycle context:
     * realtime transports should mirror `voice.room_created`, `voice.room_updated`,
     * `voice.joined`, and `voice.left`.
     *
     * @param title_id Title UUID.
     * @param params Optional room filters such as lobby_id, server_id, provider, topology, state, region, and limit.
     */
    public static listVoiceRooms<T = MultiplayerVoiceRoom[]>(title_id: string, params?: MultiplayerVoiceRoomListParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listVoiceRooms, undefined, { title_id }, params);
    }

    /**
     * Create a voice room and join the creator as the first participant.
     *
     * The backend returns `voice_token` once. Keep it client-side and use it for
     * voice heartbeat, packet send, packet polling, and leave calls. `glitch_relay`
     * can carry base64 Opus frames for prototypes, small-party fallback, or
     * signaling. For production-scale audio, set `provider: 'external'` and reuse
     * the room/token contract with WebRTC, an SFU, Vivox, Steam Networking, or an
     * engine-native transport. Lifecycle events: `voice.room_created`,
     * `voice.joined`.
     *
     * @param title_id Title UUID.
     * @param data Voice codec, topology, linked lobby/server, and owner metadata.
     * @example
     * const { data } = await Multiplayer.createVoiceRoom('title-uuid', {
     *   player_id: 'steam:76561198000000000',
     *   display_name: 'CinderAce',
     *   lobby_id: 'lobby-uuid',
     *   provider: 'glitch_relay',
     *   topology: 'lobby',
     *   codec: 'opus',
     *   sample_rate: 48000,
     *   frame_duration_ms: 20,
     *   channels: 1,
     *   metadata: { push_to_talk: true }
     * });
     */
    public static createVoiceRoom<T = MultiplayerVoiceRoomTokenResponse>(title_id: string, data: MultiplayerCreateVoiceRoomRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.createVoiceRoom, data, { title_id });
    }

    /**
     * Retrieve a voice room with participant media states.
     *
     * Use this after `voice.joined`, `voice.heartbeat`, `voice.left`, or
     * `voice.room_updated` to refresh in-game UI such as speaker lists, mute
     * icons, or team voice controls.
     *
     * @param title_id Title UUID.
     * @param voice_room_id Voice room UUID.
     */
    public static showVoiceRoom<T = MultiplayerVoiceRoom>(title_id: string, voice_room_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.showVoiceRoom, undefined, { title_id, voice_room_id });
    }

    /**
     * Update owner-controlled voice room state.
     *
     * Owner-only. Use this to close a room, adjust capacity, update moderation
     * flags, or provide external provider connection details. The backend rejects
     * lowering `max_participants` below the current participant count. Lifecycle
     * event: `voice.room_updated`.
     *
     * @param title_id Title UUID.
     * @param voice_room_id Voice room UUID.
     * @param data Owner player identity and room fields to update.
     */
    public static updateVoiceRoom<T = MultiplayerVoiceRoom>(title_id: string, voice_room_id: string, data: MultiplayerUpdateVoiceRoomRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.updateVoiceRoom, data, { title_id, voice_room_id });
    }

    /**
     * Join a voice room and receive a participant-scoped token.
     *
     * Rejoining with the same player is idempotent and rotates the token. The
     * token is used by participant endpoints instead of requiring a user JWT or
     * title token on every media request. Returns 409 when the room is closed,
     * expired, or full. Lifecycle event: `voice.joined`.
     *
     * @param title_id Title UUID.
     * @param voice_room_id Voice room UUID.
     * @param data Player identity, display name, metadata, and token TTL.
     */
    public static joinVoiceRoom<T = MultiplayerVoiceRoomTokenResponse>(title_id: string, voice_room_id: string, data: MultiplayerJoinVoiceRoomRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.joinVoiceRoom, data, { title_id, voice_room_id });
    }

    /**
     * Heartbeat voice participant state.
     *
     * Call every 10-30 seconds and whenever mute/deafen/speaking state changes.
     * `last_sequence` tells the backend how far this participant has processed
     * ordered packets. Expired participants are rejected with 409. Lifecycle event:
     * `voice.heartbeat`.
     *
     * @param data Participant voice token and mutable media state.
     */
    public static heartbeatVoice<T = MultiplayerVoiceParticipant>(data: MultiplayerVoiceHeartbeatRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.heartbeatVoice, data);
    }

    /**
     * Leave the current voice room for a participant token.
     *
     * This is idempotent for disconnect cleanup: room participant count is
     * decremented once, room ownership is transferred when possible, and an
     * empty room closes. The token remains valid only for retrying this leave
     * call; heartbeat, send, and poll calls reject left participants. Lifecycle
     * event: `voice.left`.
     *
     * @param data Participant voice token.
     */
    public static leaveVoice<T = MultiplayerVoiceParticipant>(data: MultiplayerVoiceLeaveRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.leaveVoice, data);
    }

    /**
     * Send one ordered voice-room packet.
     *
     * `audio` packets should contain compact compressed frames such as base64 Opus
     * at 48kHz mono/20ms. `offer`, `answer`, and `ice` packets support WebRTC
     * signaling. `control`, `speaking`, and `mute_state` packets are for custom
     * engine state. Audio payloads are capped at 16KB; non-audio packets at 4KB.
     * Muted participants cannot send audio. Lifecycle event: `voice.packet_sent`.
     *
     * @param data Participant token, packet type, payload, and optional duration.
     * @example
     * await Multiplayer.sendVoicePacket({
     *   voice_token: voiceToken,
     *   packet_type: 'audio',
     *   payload: base64OpusFrame,
     *   duration_ms: 20
     * });
     */
    public static sendVoicePacket<T = MultiplayerVoicePacket>(data: MultiplayerVoicePacketRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.sendVoicePacket, data);
    }

    /**
     * Poll ordered voice-room packets after a known sequence.
     *
     * Defaults to excluding packets sent by the caller. Use the highest returned
     * sequence as the next `after_sequence` cursor. This is useful for fallback
     * relay, WebRTC signaling, reconnect recovery, and small-party prototypes.
     * Lifecycle event: `voice.packet_polled`.
     *
     * @param data Participant token, optional sequence cursor, limit, and self-exclusion flag.
     */
    public static pollVoicePackets<T = MultiplayerVoicePacket[]>(data: MultiplayerVoicePollRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.pollVoicePackets, data);
    }

    /**
     * Browse public, joinable multiplayer servers for a title.
     *
     * Default results exclude private, draining, offline, stale, expired, and full
     * servers. Title administrators can pass `include_private` to inspect servers
     * that normal clients cannot join.
     *
     * @param title_id Title UUID.
     * @param params Optional server browser filters.
     */
    public static browseServers<T = MultiplayerServer[]>(title_id: string, params?: MultiplayerServerBrowserParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.browseServers, undefined, { title_id }, params);
    }

    /**
     * Register or refresh a multiplayer server and receive a one-time server token.
     *
     * Store `server_token` only on the server process. The backend stores only a
     * hash and will not return the plain token again. Counts are validated so
     * `current_players + bot_players` cannot exceed `max_players`. Lifecycle event:
     * `server.registered`.
     *
     * @param title_id Title UUID.
     * @param data Server browser, connection, rule, and capacity metadata.
     * @example
     * Multiplayer.registerServer('title-uuid', {
     *   name: 'Ranked US Central 01',
     *   server_type: 'dedicated',
     *   status: 'active',
     *   host: '203.0.113.42',
     *   game_port: 7777,
     *   query_port: 27015,
     *   transport: 'udp',
     *   max_players: 16,
     *   secure: true,
     *   tags: ['ranked', 'duos']
     * });
     */
    public static registerServer<T = MultiplayerRegisterServerResponse>(title_id: string, data: MultiplayerRegisterServerRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.registerServer, data, { title_id });
    }

    /**
     * Heartbeat a multiplayer server with its dedicated `server_token`.
     *
     * Call every 30-60 seconds and whenever player counts, rules, or metadata
     * change. Stale servers are hidden from default browsing and reservation.
     * This endpoint is for dedicated/listen server processes and does not require
     * a user JWT. Lifecycle event: `server.heartbeat`.
     *
     * @param title_id Title UUID.
     * @param server_id Server UUID.
     * @param data Server token and optional mutable server state.
     */
    public static heartbeatServer<T = MultiplayerServer>(title_id: string, server_id: string, data: MultiplayerServerHeartbeatRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.heartbeatServer, data, { title_id, server_id });
    }

    /**
     * Reserve a short-lived slot on a multiplayer server before connecting.
     *
     * Reservations protect capacity during game handoff. The backend rejects stale,
     * private, full, draining, offline, expired, or duplicate open reservations.
     * The plain `reservation_token` is returned once and is used for session
     * heartbeat/release calls. Lifecycle event: `server.reserved`.
     *
     * @param title_id Title UUID.
     * @param server_id Server UUID.
     * @param data Optional player/lobby identity and reservation TTL.
     */
    public static reserveServer<T = MultiplayerReserveServerResponse>(title_id: string, server_id: string, data?: MultiplayerReserveServerRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.reserveServer, data, { title_id, server_id });
    }

    /**
     * Heartbeat an open multiplayer session reservation.
     *
     * Use this after a successful reservation while the client is connecting or
     * playing. Expired sessions are marked expired and capacity is recovered before
     * the backend returns 409. Lifecycle events: `session.heartbeat` or
     * `session.expired`.
     *
     * @param data Reservation token and optional state/TTL.
     */
    public static heartbeatSession<T = MultiplayerSession>(data: MultiplayerSessionHeartbeatRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.heartbeatSession, data);
    }

    /**
     * Release an open multiplayer session reservation.
     *
     * Call this on normal disconnect, failed connection attempts, or shutdown so
     * server capacity is decremented promptly. The backend makes release safe to
     * call more than once for an already closed reservation. Lifecycle event:
     * `session.released`.
     *
     * @param data Reservation token returned by `reserveServer`.
     */
    public static releaseSession<T = MultiplayerSession>(data: MultiplayerSessionReleaseRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.releaseSession, data);
    }

    /**
     * Issue a short-lived multiplayer auth ticket for a player.
     *
     * The plain `auth_ticket` is returned once and only a hash is stored by the
     * backend. Use this for P2P or dedicated-server admission before game traffic
     * begins. `remote_identity` can bind the ticket to a server or validator.
     * Lifecycle event: `auth_ticket.issued`.
     *
     * @param title_id Title UUID.
     * @param data Player identity, optional remote identity, and TTL.
     */
    public static issueAuthTicket<T = MultiplayerIssueAuthTicketResponse>(title_id: string, data?: MultiplayerIssueAuthTicketRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.issueAuthTicket, data, { title_id });
    }

    /**
     * Validate a multiplayer auth ticket from a trusted title/user context.
     *
     * Pass `consume: true` for one-time tickets to prevent replay. Dedicated
     * servers should usually call `validateAuthTicketForServer` so they can use
     * `server_token` instead of a title token or user JWT. Lifecycle event:
     * `auth_ticket.validated`.
     *
     * @param title_id Title UUID.
     * @param data Ticket, optional remote identity check, and consume flag.
     */
    public static validateAuthTicket<T = MultiplayerValidateAuthTicketResponse>(title_id: string, data: MultiplayerValidateAuthTicketRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.validateAuthTicket, data, { title_id });
    }

    /**
     * Validate an auth ticket as a dedicated server.
     *
     * This server-token endpoint lets a dedicated server admit players without
     * holding a user JWT or title token. Pass `consume: true` to prevent replay.
     * Lifecycle event: `auth_ticket.validated`.
     *
     * @param title_id Title UUID.
     * @param server_id Server UUID.
     * @param data Server token, player auth ticket, optional remote identity, and consume flag.
     */
    public static validateAuthTicketForServer<T = MultiplayerValidateAuthTicketResponse>(title_id: string, server_id: string, data: MultiplayerValidateAuthTicketForServerRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.validateAuthTicketForServer, data, { title_id, server_id });
    }

    /**
     * List a player's server favorites or history entries.
     *
     * Use this for Steam-like favorites and recent servers tabs. Title-token
     * clients should pass `player_id`; user JWT clients default to the user UUID.
     *
     * @param title_id Title UUID.
     * @param params Optional player and favorite/history filter.
     */
    public static listFavorites<T = MultiplayerServerFavorite[]>(title_id: string, params?: MultiplayerFavoritesParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listFavorites, undefined, { title_id }, params);
    }

    /**
     * Add or update a favorite/history server entry for a player.
     *
     * Provide `server_id` for a registered Glitch server, or `host` plus
     * `game_port` for a direct/community server. Lifecycle event:
     * `favorite.upserted`.
     *
     * @param title_id Title UUID.
     * @param data Favorite/history target and optional metadata.
     */
    public static addFavorite<T = MultiplayerServerFavorite>(title_id: string, data: MultiplayerFavoriteRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.addFavorite, data, { title_id });
    }

    /**
     * Delete a player's favorite/history server entry.
     *
     * The SDK sends optional `player_id` as a query parameter because the shared
     * request helper treats DELETE payloads as query params. This maps cleanly to
     * the backend's optional player identity validation for title-token clients.
     * Lifecycle event: `favorite.deleted`.
     *
     * @param title_id Title UUID.
     * @param favorite_id Favorite/history UUID.
     * @param params Optional player_id for title-token clients.
     */
    public static deleteFavorite<T = MultiplayerDeleteFavoriteResponse>(title_id: string, favorite_id: string, params?: MultiplayerDeleteFavoriteParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.deleteFavorite, undefined, { title_id, favorite_id }, params);
    }

    // -----------------------------------------------------------------------
    // MMO world layer
    // -----------------------------------------------------------------------

    /**
     * List realms (persistent world shards) so a player can choose where to log in.
     *
     * @param title_id Title UUID.
     * @param params Optional region/status filters; recommended realms sort first.
     * @example
     * Multiplayer.listRealms('title-uuid', { region: 'us-central', status: 'active' });
     */
    public static listRealms<T = MultiplayerRealm[]>(title_id: string, params?: MultiplayerRealmListParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listRealms, undefined, { title_id }, params);
    }

    /**
     * Create a realm. Requires a title administrator JWT.
     *
     * @param title_id Title UUID.
     * @param data Realm configuration.
     * @example
     * Multiplayer.createRealm('title-uuid', { name: 'Aurora', region: 'us-central', population_cap: 5000, recommended: true });
     */
    public static createRealm<T = MultiplayerRealm>(title_id: string, data: MultiplayerCreateRealmRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.createRealm, data, { title_id });
    }

    /**
     * Retrieve a single realm.
     *
     * @param title_id Title UUID.
     * @param realm_id Realm UUID.
     */
    public static showRealm<T = MultiplayerRealm>(title_id: string, realm_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.showRealm, undefined, { title_id, realm_id });
    }

    /**
     * Update a realm (status, population cap, ruleset). Requires a title admin JWT.
     *
     * @param title_id Title UUID.
     * @param realm_id Realm UUID.
     * @param data Fields to update.
     */
    public static updateRealm<T = MultiplayerRealm>(title_id: string, realm_id: string, data: MultiplayerUpdateRealmRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.updateRealm, data, { title_id, realm_id });
    }

    /**
     * List the zones defined for a realm.
     *
     * @param title_id Title UUID.
     * @param realm_id Realm UUID.
     * @param params Optional zone_type filter.
     */
    public static listZones<T = MultiplayerZone[]>(title_id: string, realm_id: string, params?: MultiplayerZoneListParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listZones, undefined, { title_id, realm_id }, params);
    }

    /**
     * Create a zone in a realm. Requires a title administrator JWT.
     *
     * @param title_id Title UUID.
     * @param realm_id Realm UUID.
     * @param data Zone configuration, including interest-management grid cell size.
     * @example
     * Multiplayer.createZone('title-uuid', 'realm-uuid', {
     *   zone_key: 'ashfall_valley',
     *   display_name: 'Ashfall Valley',
     *   zone_type: 'overworld',
     *   max_players_per_instance: 100,
     *   grid_cell_size: 64
     * });
     */
    public static createZone<T = MultiplayerZone>(title_id: string, realm_id: string, data: MultiplayerCreateZoneRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.createZone, data, { title_id, realm_id });
    }

    /**
     * List the active/other instances (runtime copies) of a zone.
     *
     * @param title_id Title UUID.
     * @param zone_id Zone UUID.
     * @param params Optional state filter.
     */
    public static listInstances<T = MultiplayerInstance[]>(title_id: string, zone_id: string, params?: MultiplayerInstanceListParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listInstances, undefined, { title_id, zone_id }, params);
    }

    /**
     * Retrieve a single instance.
     *
     * @param title_id Title UUID.
     * @param instance_id Instance UUID.
     */
    public static showInstance<T = MultiplayerInstance>(title_id: string, instance_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.showInstance, undefined, { title_id, instance_id });
    }

    /**
     * List players present in an instance. Pass grid_cell (and optional radius) to
     * receive only players in the caller's area of interest — the key to keeping
     * per-player fan-out bounded regardless of how populated the zone is.
     *
     * @param title_id Title UUID.
     * @param instance_id Instance UUID.
     * @param params grid_cell "cx:cy" and radius (0-4) to scope the query.
     * @example
     * Multiplayer.listInstancePresence('title-uuid', 'instance-uuid', { grid_cell: '12:8', radius: 1 });
     */
    public static listInstancePresence<T = MultiplayerPresence[]>(title_id: string, instance_id: string, params?: MultiplayerInstancePresenceParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listInstancePresence, undefined, { title_id, instance_id }, params);
    }

    /**
     * Enter a zone. The backend places the player into an active instance with
     * capacity (creating a new layer if all are full), enforces bans and realm
     * capacity, and upserts presence. Returns the instance and presence so the
     * client can connect and subscribe to the instance's real-time group.
     *
     * @param title_id Title UUID.
     * @param data Realm/zone target plus optional spawn position and metadata.
     * @example
     * Multiplayer.enterZone('title-uuid', {
     *   player_id: 'steam:765...',
     *   realm_id: 'realm-uuid',
     *   zone_id: 'zone-uuid',
     *   pos_x: 128.0, pos_z: 64.0
     * });
     */
    public static enterZone<T = MultiplayerEnterZoneResponse>(title_id: string, data: MultiplayerEnterZoneRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.enterZone, data, { title_id });
    }

    /**
     * Update presence (position, heading, rich status) and refresh the TTL. Call
     * on a movement interval and on notable state changes.
     *
     * @param title_id Title UUID.
     * @param data New position/status for the player.
     */
    public static updatePresence<T = MultiplayerPresence>(title_id: string, data: MultiplayerUpdatePresenceRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.updatePresence, data, { title_id });
    }

    /**
     * Leave the world. Frees the player's instance slot and realm population.
     *
     * @param title_id Title UUID.
     * @param data Optional player_id for title-token clients.
     */
    public static leaveWorld<T = MultiplayerPresence>(title_id: string, data?: MultiplayerLeaveWorldRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.leaveWorld, data, { title_id });
    }

    // -----------------------------------------------------------------------
    // Matchmaking
    // -----------------------------------------------------------------------

    /**
     * Enqueue a matchmaking ticket. Idempotent per (queue, player): an existing
     * open ticket is returned rather than duplicated, so retries are safe. Poll
     * the ticket or subscribe to `matchmaking.matched` for the assignment.
     *
     * @param title_id Title UUID.
     * @param data Queue name plus optional party, skill, region, and attributes.
     * @example
     * Multiplayer.enqueueTicket('title-uuid', { player_id: 'steam:765...', queue: 'ranked_2v2', skill: 1840, region: 'us-central' });
     */
    public static enqueueTicket<T = MultiplayerMatchmakingTicket>(title_id: string, data: MultiplayerEnqueueTicketRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.enqueueTicket, data, { title_id });
    }

    /**
     * Poll a matchmaking ticket. A queued ticket past its TTL is reported as
     * `timed_out`; a matched ticket carries the connection `assignment`.
     *
     * @param title_id Title UUID.
     * @param ticket_id Ticket UUID.
     */
    public static showTicket<T = MultiplayerMatchmakingTicket>(title_id: string, ticket_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.showTicket, undefined, { title_id, ticket_id });
    }

    /**
     * Cancel a queued matchmaking ticket.
     *
     * @param title_id Title UUID.
     * @param ticket_id Ticket UUID.
     */
    public static cancelTicket<T = MultiplayerMatchmakingTicket>(title_id: string, ticket_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.cancelTicket, undefined, { title_id, ticket_id });
    }

    // -----------------------------------------------------------------------
    // Real-time negotiate + trust/moderation
    // -----------------------------------------------------------------------

    /**
     * Negotiate a real-time push connection. Returns the authorized group names
     * and the push endpoint. When SignalR/Web PubSub is configured, an
     * access_token scoped to those groups is included; otherwise `configured` is
     * false and the client should fall back to the polling endpoints.
     *
     * @param title_id Title UUID.
     * @param data Optional player_id and the scopes (lobby/voice/zone/instance) to subscribe to.
     * @example
     * Multiplayer.negotiateRealtime('title-uuid', { player_id: 'steam:765...', scopes: [{ type: 'instance', id: 'instance-uuid' }] });
     */
    public static negotiateRealtime<T = MultiplayerRealtimeNegotiateResponse>(title_id: string, data?: MultiplayerRealtimeNegotiateRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.negotiateRealtime, data, { title_id });
    }

    /**
     * List bans for a title. Requires a title administrator JWT.
     *
     * @param title_id Title UUID.
     * @param params Optional scope/player/source filters and active_only.
     */
    public static listBans<T = MultiplayerBan[]>(title_id: string, params?: MultiplayerBanListParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listBans, undefined, { title_id }, params);
    }

    /**
     * Ban a player at a scope (title/realm/lobby/server/voice). Requires a title
     * administrator JWT. Omit expires_at for a permanent ban.
     *
     * @param title_id Title UUID.
     * @param data Ban target and scope.
     * @example
     * Multiplayer.createBan('title-uuid', { player_id: 'steam:765...', scope: 'title', reason: 'Cheating: aimbot' });
     */
    public static createBan<T = MultiplayerBan>(title_id: string, data: MultiplayerCreateBanRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.createBan, data, { title_id });
    }

    /**
     * Lift a ban. Requires a title administrator JWT.
     *
     * @param title_id Title UUID.
     * @param ban_id Ban UUID.
     */
    public static deleteBan<T = MultiplayerDeleteBanResponse>(title_id: string, ban_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.deleteBan, undefined, { title_id, ban_id });
    }

    // ----- Player Session Token (verified identity) --------------------------

    private static playerToken: string | null = null;

    private static runtime: MultiplayerRuntimeContext = {
        getToken: () => Multiplayer.playerToken,
        setToken: (token: string | null) => { Multiplayer.playerToken = token; },
    };

    /** Disconnect reason codes your UI must handle (show Retry and Leave). */
    public static disconnectReasons: MultiplayerDisconnectReason[] = MULTIPLAYER_DISCONNECT_REASONS;

    /**
     * Use this Player Session Token on every multiplayer call
     * (sent as X-Glitch-Player-Token next to the title token). createPlayerSession
     * sets and refreshes it for you.
     */
    public static setPlayerToken(token: string | null): void {
        Multiplayer.playerToken = token;
    }

    public static getPlayerToken(): string | null {
        return Multiplayer.playerToken;
    }

    public static clearPlayerToken(): void {
        Multiplayer.playerToken = null;
    }

    private static request<T>(route: Route, data?: object, routeReplace?: { [key: string]: any }, params?: Record<string, any>): AxiosPromise<Response<T>> {
        if (!Multiplayer.playerToken) {
            return Requests.processRoute<T>(route, data, routeReplace, params);
        }
        return Requests.processRoute<T>(route, data, routeReplace, params, { headers: { [PLAYER_TOKEN_HEADER]: Multiplayer.playerToken } });
    }

    /**
     * Get a verified identity and keep it fresh. Generates a non-extractable
     * proof key (Ed25519, or P-256 where Ed25519 is unavailable), issues a guest
     * PST bound to install_id (or an account PST with user_token), stores
     * guest_secret (localStorage by default), sets the player token for all
     * Multiplayer calls, and refreshes it before refresh_before.
     *
     * @example
     * const session = await Multiplayer.createPlayerSession({ title_id, install_id });
     * session.playerId; // "guest_..."
     */
    public static createPlayerSession(options: MultiplayerCreatePlayerSessionOptions): Promise<MultiplayerPlayerSession> {
        return new MultiplayerPlayerSession(Multiplayer.runtime, options).start();
    }

    /**
     * Verify another player's PST and their signature over your nonce before
     * trusting their player_id. Default asks Glitch (also checks bans);
     * offline: true verifies against the JWKS locally (no ban check).
     */
    public static verifyPeerIdentity(args: { title_id: string; player_token: string; nonce: string; proof?: string; offline?: boolean }): Promise<MultiplayerPeerVerification> {
        return verifyPeerIdentity(Multiplayer.runtime, args);
    }

    /**
     * Subscribe to a lobby's ordered events. Uses the realtime WebSocket when the
     * game has it, otherwise (or when the socket drops) polls events with
     * ETag/304 and after_sequence, and catches up after every reconnect. Each
     * event is delivered once, in sequence order.
     */
    public static connectLobbyEvents(options: MultiplayerLobbyEventsOptions): Promise<MultiplayerLobbyEventStream> {
        return connectLobbyEvents(Multiplayer.runtime, options);
    }

    /**
     * Heartbeat a lobby at the server's next_heartbeat_ms. Hosts pass asHost and
     * hostEpoch; onStepDown fires when a newer host exists.
     */
    public static startLobbyHeartbeat(options: MultiplayerLobbyHeartbeatOptions): MultiplayerLobbyHeartbeat {
        return startLobbyHeartbeat(Multiplayer.runtime, options);
    }

    /**
     * Create an RTCPeerConnection with this player's own STUN/TURN credentials.
     * Refreshes them and calls restartIce() before they expire; onReason gets
     * peer_unreachable or relay_unavailable when the connection fails.
     */
    public static createPeerConnection(options: MultiplayerPeerConnectionOptions): Promise<MultiplayerPeerConnection> {
        return createPeerConnection(Multiplayer.runtime, options);
    }

    /** Public keys for verifying PSTs offline (select by kid). */
    public static getPlayerJwks<T = { keys: Array<Record<string, string>> }>(title_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.getPlayerJwks, undefined, { title_id });
    }

    /** Issue a guest PST bound to install_id (title token). Store the returned guest_secret. */
    public static issueGuestIdentity<T = MultiplayerPlayerTokenResponse>(title_id: string, data: MultiplayerGuestIdentityRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.issueGuestIdentity, data, { title_id });
    }

    /** Issue an account PST; the configured auth token must be the player's Glitch user JWT. */
    public static issueAccountIdentity<T = MultiplayerPlayerTokenResponse>(title_id: string, data: MultiplayerAccountIdentityRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.issueAccountIdentity, data, { title_id });
    }

    /** Hosted login: create a one-time claim code for return_origin (user JWT). */
    public static createIdentityHandoff<T = any>(title_id: string, data: MultiplayerIdentityHandoffRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.createIdentityHandoff, data, { title_id });
    }

    /** Hosted login: exchange the claim code for an account PST (title token). */
    public static claimIdentityHandoff<T = MultiplayerPlayerTokenResponse>(title_id: string, data: MultiplayerIdentityClaimRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.claimIdentityHandoff, data, { title_id });
    }

    /** Refresh the current PST; proof signs "glitch-pst-refresh:{jti}". */
    public static refreshPlayerToken<T = MultiplayerPlayerTokenResponse>(title_id: string, data: MultiplayerRefreshPlayerTokenRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.refreshPlayerToken, data, { title_id });
    }

    /** Server-side check of a peer's PST, nonce proof and bans. */
    public static verifyPlayerToken<T = MultiplayerPeerVerification>(title_id: string, data: MultiplayerVerifyPlayerTokenRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.verifyPlayerToken, data, { title_id });
    }

    /** STUN + per-player TURN credentials for RTCPeerConnection. */
    public static getIceServers<T = MultiplayerIceServersData>(title_id: string, data?: { lobby_id?: string }): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.getIceServers, data || {}, { title_id });
    }

    /** Lobby presence heartbeat; returns host_epoch and step_down. */
    public static heartbeatLobby<T = MultiplayerLobbyHeartbeatStatus>(title_id: string, lobby_id: string, data?: MultiplayerLobbyHeartbeatRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.heartbeatLobby, data || {}, { title_id, lobby_id });
    }

    /** Ordered lobby events after a sequence (polling fallback / catch-up). */
    public static listLobbyEvents<T = MultiplayerLobbyEventEnvelope[]>(title_id: string, lobby_id: string, params?: MultiplayerLobbyEventsParams): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.listLobbyEvents, undefined, { title_id, lobby_id }, params);
    }

    /** Host-only snapshot upload, fenced by host_epoch. */
    public static uploadLobbySnapshot<T = MultiplayerSnapshot>(title_id: string, lobby_id: string, data: MultiplayerSnapshotUploadRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.uploadLobbySnapshot, data, { title_id, lobby_id });
    }

    /** Latest snapshot (members only); payload is base64. */
    public static getLatestLobbySnapshot<T = MultiplayerSnapshot>(title_id: string, lobby_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.getLatestLobbySnapshot, undefined, { title_id, lobby_id });
    }

    /** Report direct/relay/failed outcomes; feeds host election and health. */
    public static reportConnectivity<T = { recorded: number; reachability_score: number }>(title_id: string, lobby_id: string, data: MultiplayerConnectivityRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.reportConnectivity, data, { title_id, lobby_id });
    }

    /** Host removes a member (send host_epoch). */
    public static kickLobbyMember<T = MultiplayerLobbyMember>(title_id: string, lobby_id: string, data: MultiplayerKickRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.kickLobbyMember, data, { title_id, lobby_id });
    }

    /** Invite a player to the lobby (delivered over realtime). */
    public static invitePlayer<T = { invited: boolean; delivered_realtime: boolean }>(title_id: string, lobby_id: string, data: MultiplayerInviteRequest): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.invitePlayer, data, { title_id, lobby_id });
    }

    /** Per-game multiplayer settings (title administrator JWT). */
    public static getMultiplayerSettings<T = MultiplayerSettings>(title_id: string): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.getMultiplayerSettings, undefined, { title_id });
    }

    /** Change per-game multiplayer settings (title administrator JWT). */
    public static updateMultiplayerSettings<T = MultiplayerSettings>(title_id: string, data: Partial<MultiplayerSettings>): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.updateMultiplayerSettings, data, { title_id });
    }

    /** Connection shares, relay usage, migrations, 429s and unverified share. */
    public static getMultiplayerHealth<T = any>(title_id: string, params?: { hours?: number }): AxiosPromise<Response<T>> {
        return Multiplayer.request(MultiplayerRoute.routes.getMultiplayerHealth, undefined, { title_id }, params);
    }

}

export default Multiplayer;
