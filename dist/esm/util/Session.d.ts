declare class Session {
    private static _id_key;
    private static _first_name_key;
    private static _last_name_key;
    private static _username_key;
    private static _email_key;
    static isLoggedIn(): boolean;
    static getAuthToken(): string | null;
    static getID(): string | null;
    static getFirstName(): string | null;
    static getLastName(): string | null;
    static getEmail(): string | null;
    static hasJoinedCommunity(): boolean;
    static end(): void;
    static processAuthentication(data: {
        token: {
            access_token: string;
            expires_in: number;
        };
        id: string;
        first_name: string;
        last_name: string;
        email: string;
        username: string;
    }): void;
    /**
     * Header every request authenticated by the HttpOnly session cookie must
     * carry. It forces a CORS preflight, which the API only passes for trusted
     * origins (www.glitch.fun, community subdomains, ps-* hosts).
     */
    static readonly CLIENT_HEADER = "X-Glitch-Client";
    private static sessionUrl;
    private static sessionRequest;
    private static sessionUser;
    /**
     * Load sign-in from the HttpOnly `glitch_session` cookie shared across
     * glitch.fun subdomains: `GET /auth/session` with credentials. On success the
     * token is stored (memory and host-only storage, never a cookie) and the
     * user is returned. Returns null when there is no session (401/400). Throws
     * when the endpoint refuses this origin (403) or is unreachable.
     */
    static fetchSharedSession(): Promise<any | null>;
    /**
     * After a login on a trusted origin, exchange its bearer token (once) for
     * the HttpOnly session cookie: `POST /auth/session/upgrade`. Returns true
     * when the cookie was set.
     */
    static establishSharedSession(token?: string | null): Promise<boolean>;
    /**
     * One-time migration: exchange a token an older SDK left in a JS-readable
     * cookie for the HttpOnly session (the old token is revoked), then erase
     * the old cookies. Returns the user, or null when there was nothing to
     * migrate or the old token was rejected.
     */
    static upgradeLegacySession(): Promise<any | null>;
    /**
     * Sign out everywhere on glitch.fun: revoke the HttpOnly session and the
     * current bearer token (`POST /auth/session/logout`), then clear local state.
     */
    static signOutSharedSession(): Promise<void>;
    /**
     * Generate a tracking token for analytics collection
     * @param titleId The title ID to generate token for
     * @param secret The secret key (should match server config)
     * @returns HMAC-SHA256 token
     * @throws Error if crypto operations fail
     */
    static generateTrackingToken(titleId: string, secret: string): string;
}
export default Session;
