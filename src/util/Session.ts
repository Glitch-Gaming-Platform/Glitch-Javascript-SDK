import { Config } from "../config";
import Storage from "./Storage";
import CryptoJS from 'crypto-js';

// Type declarations for crypto functionality
interface HmacInterface {
  update(data: string): HmacInterface;
  digest(encoding: 'hex'): string;
}

interface CryptoInterface {
  createHmac(algorithm: string, secret: string): HmacInterface;
}

// Browser implementation using crypto-js
class BrowserCrypto implements CryptoInterface {
  private CryptoJS: any;

  constructor() {
    this.CryptoJS = CryptoJS;
  }

  createHmac(algorithm: string, secret: string): HmacInterface {
    let data = '';

    const hmac: HmacInterface = {
      update: (updateData: string): HmacInterface => {
        data = updateData;
        return hmac;
      },
      digest: (encoding: 'hex'): string => {
        if (encoding !== 'hex') {
          throw new Error('Only hex encoding is supported in browser implementation');
        }
        return this.CryptoJS.HmacSHA256(data, secret).toString(this.CryptoJS.enc.Hex);
      }
    };

    return hmac;
  }
}

// Node.js implementation that maintains sync interface
class NodeCrypto implements CryptoInterface {
  private crypto?: typeof import('crypto');

  constructor() {
    // Use dynamic import but handle it synchronously for interface compliance
    try {
      // This will throw in browser environments
      this.crypto = require('crypto');
    } catch (e) {
      this.crypto = undefined;
    }
  }

  createHmac(algorithm: string, secret: string): HmacInterface {
    if (!this.crypto) {
      throw new Error('Node.js crypto module not available');
    }
    return this.crypto.createHmac(algorithm, secret);
  }
}

// Determine which crypto implementation to use
const getCrypto = (): CryptoInterface => {
  try {
    // Check if we're in Node.js environment and crypto is available
    if (typeof process !== 'undefined' && process.versions?.node) {
      const nodeCrypto = new NodeCrypto();
      // Verify crypto was actually loaded
      try {
        nodeCrypto.createHmac('sha256', 'test');
        return nodeCrypto;
      } catch (e) {
        console.warn('Node.js crypto not available, falling back to browser implementation');
      }
    }
  } catch (e) {
    console.warn('Node.js environment detection failed, falling back to browser implementation');
  }
  // Fall back to browser implementation
  return new BrowserCrypto();
};

// Singleton crypto instance
const cryptoInstance: CryptoInterface = getCrypto();

class Session {
  private static _id_key = 'user_id';
  private static _first_name_key = 'user_first_name';
  private static _last_name_key = 'user_last_name';
  private static _username_key = 'username';
  private static _email_key = 'email';

  public static isLoggedIn(): boolean {
    const authToken = Storage.getAuthToken();
    const expired = Storage.isTokenExpired();

    if (expired) {
      Session.end(); // Auto-clear if expired
      return false;
    }

    return authToken !== null && authToken !== 'null' && authToken !== undefined;
  }


  public static getAuthToken(): string | null {
    return Storage.getAuthToken();
  }

  public static getID(): string | null {
    return Storage.get(Session._id_key);
  }

  public static getFirstName(): string | null {
    return Storage.get(Session._first_name_key);
  }

  public static getLastName(): string | null {
    return Storage.get(Session._last_name_key);
  }

  public static getEmail(): string | null {
    return Storage.get(Session._email_key);
  }

  public static hasJoinedCommunity(): boolean {
    const community = Storage.get('community');
    return !!community?.me;
  }

  public static end(): void {
    Storage.setAuthToken(null);
    Storage.set('glitch_token_expiry', null); // Clear expiry
    Storage.eraseCookie('glitch_token_expiry');
    Storage.set(Session._id_key, null);
    Storage.set(Session._first_name_key, null);
    Storage.set(Session._last_name_key, null);
    Storage.set(Session._email_key, null);
    Storage.set(Session._username_key, null);
  }

  public static processAuthentication(data: {
    token: { access_token: string, expires_in: number }, // Added expires_in
    id: string,
    first_name: string,
    last_name: string,
    email: string,
    username: string
  }): void {
    Storage.setAuthToken(data.token.access_token);
    Storage.setTokenExpiry(data.token.expires_in); // Save the timeout

    Storage.set(Session._id_key, data.id);
    Storage.set(Session._first_name_key, data.first_name);
    Storage.set(Session._last_name_key, data.last_name);
    Storage.set(Session._username_key, data.username);
    Storage.set(Session._email_key, data.email);

    Config.setAuthToken(data.token.access_token);
  }

  /**
   * Header every request authenticated by the HttpOnly session cookie must
   * carry. It forces a CORS preflight, which the API only passes for trusted
   * origins (www.glitch.fun, community subdomains, ps-* hosts).
   */
  public static readonly CLIENT_HEADER = 'X-Glitch-Client';

  private static sessionUrl(path: string = ''): string {
    const base = Config.getBaseUrl();
    if (!base) {
      throw new Error('Glitch base URL is not configured.');
    }
    return `${String(base).replace(/\/+$/, '')}/auth/session${path}`;
  }

  private static async sessionRequest(
    path: string,
    method: 'GET' | 'POST',
    token?: string | null,
    body?: Record<string, any>
  ): Promise<{ ok: boolean; status: number; data: any }> {
    if (typeof fetch !== 'function') {
      throw new Error('fetch is not available in this environment.');
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      [Session.CLIENT_HEADER]: '1',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(Session.sessionUrl(path), {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    let data: any = null;
    try {
      data = await response.json();
    } catch (e) {
      data = null;
    }

    return { ok: response.ok, status: response.status, data };
  }

  private static sessionUser(result: { ok: boolean; data: any }): any | null {
    const user = result?.data?.data;
    return result?.ok && typeof user?.token?.access_token === 'string' && user.token.access_token ? user : null;
  }

  /**
   * Load sign-in from the HttpOnly `glitch_session` cookie shared across
   * glitch.fun subdomains: `GET /auth/session` with credentials. On success the
   * token is stored (memory and host-only storage, never a cookie) and the
   * user is returned. Returns null when there is no session (401/400). Throws
   * when the endpoint refuses this origin (403) or is unreachable.
   */
  public static async fetchSharedSession(): Promise<any | null> {
    const result = await Session.sessionRequest('', 'GET');
    const user = Session.sessionUser(result);

    if (user) {
      Session.processAuthentication(user);
      return user;
    }

    if (result.status === 401 || result.status === 400) {
      return null;
    }

    throw new Error(`Glitch shared session unavailable (${result.status}).`);
  }

  /**
   * After a login on a trusted origin, exchange its bearer token (once) for
   * the HttpOnly session cookie: `POST /auth/session/upgrade`. Returns true
   * when the cookie was set.
   */
  public static async establishSharedSession(token: string | null = Storage.getAuthToken()): Promise<boolean> {
    if (!token) return false;
    const result = await Session.sessionRequest('/upgrade', 'POST', token, {});
    return Session.sessionUser(result) !== null;
  }

  /**
   * One-time migration: exchange a token an older SDK left in a JS-readable
   * cookie for the HttpOnly session (the old token is revoked), then erase
   * the old cookies. Returns the user, or null when there was nothing to
   * migrate or the old token was rejected.
   */
  public static async upgradeLegacySession(): Promise<any | null> {
    const legacy = Storage.readLegacyCookie('glitch_auth_token');
    if (typeof legacy !== 'string' || !legacy || legacy === 'null') {
      return null;
    }

    const result = await Session.sessionRequest('/upgrade', 'POST', legacy, { legacy: true });
    ['glitch_auth_token', 'glitch_token_expiry', 'email'].forEach((key) => Storage.eraseCookie(key));

    const user = Session.sessionUser(result);
    if (user) {
      Session.processAuthentication(user);
    }
    return user;
  }

  /**
   * Sign out everywhere on glitch.fun: revoke the HttpOnly session and the
   * current bearer token (`POST /auth/session/logout`), then clear local state.
   */
  public static async signOutSharedSession(): Promise<void> {
    const token = Storage.getAuthToken();
    try {
      await Session.sessionRequest('/logout', 'POST', token, {});
    } finally {
      Session.end();
    }
  }

  /**
   * Generate a tracking token for analytics collection
   * @param titleId The title ID to generate token for
   * @param secret The secret key (should match server config)
   * @returns HMAC-SHA256 token
   * @throws Error if crypto operations fail
   */
  public static generateTrackingToken(titleId: string, secret: string): string {
    try {
      if (!titleId) {
        throw new Error('titleId is required');
      }
      if (!secret) {
        throw new Error('secret is required');
      }

      return cryptoInstance
        .createHmac('sha256', secret)
        .update(titleId)
        .digest('hex');
    } catch (error) {
      console.error('Failed to generate tracking token:', error);
      throw new Error('Failed to generate tracking token');
    }
  }
}

export default Session;
