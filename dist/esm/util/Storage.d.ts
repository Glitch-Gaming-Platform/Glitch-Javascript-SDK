declare class Storage {
    private static rootDomain;
    private static data;
    private static crossDomainKeys;
    private static sessionKeys;
    static isSessionKey(key: string): boolean;
    static setRootDomain(rootDomain: string): void;
    private static getStorageKey;
    private static shouldShareAcrossSubdomains;
    static set(key: string, value: any): void;
    static get(key: string): any;
    static setAuthToken(token: string | null): void;
    static getAuthToken(): string | null;
    static eraseCookie(name: string): void;
    private static setCookie;
    /**
     * Read a token left in a JS-readable cookie by an older SDK, for the one-time
     * exchange in Session.upgradeLegacySession(). Not used for normal reads.
     */
    static readLegacyCookie(name: string): any;
    private static getCookie;
    static setTokenExpiry(expiresInSeconds: number): void;
    static getTokenExpiry(): number | null;
    static isTokenExpired(): boolean;
}
export default Storage;
