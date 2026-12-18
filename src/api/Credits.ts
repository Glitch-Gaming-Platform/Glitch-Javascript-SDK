import { AxiosPromise, AxiosRequestConfig } from 'axios';
import CreditsRoute from '../routes/CreditsRoute';
import Requests from '../util/Requests';
import Response from '../util/Response';

/**
 * Glitch Credits: a cross-game player wallet on the player's Glitch account.
 *
 * 100 credits = US$1 list value. Paid credits never expire. Closed loop: no
 * cash-out, transfers or gifting.
 *
 * WHO MAY CALL THIS MODULE
 * - Only the Glitch frontend itself (wallet page and the Glitch-hosted checkout),
 *   authenticated with the player's Glitch account JWT (`Authorization: Bearer <jwt>`,
 *   set through `Glitch.config.setAuthToken`). Scoped `gl_player_` commerce tokens
 *   and `gl_mcp_` tokens are rejected by the backend.
 * - NEVER call it from game code. Games never see a player's balance, and there is
 *   no game-callable spend method: credits are spent only when the player explicitly
 *   confirms a purchase on the Glitch-hosted checkout page
 *   (`Microtransactions.checkout` with `payment_method: 'glitch_credits'`, which the
 *   backend accepts only from the Glitch frontend origin). Games keep using the
 *   normal hosted checkout and handoff; no integration changes are needed.
 */
export type CreditsEnvironment = 'live' | 'sandbox';
export type CreditsWalletStatus = 'active' | 'frozen' | 'closed';
export type CreditsTransactionType = 'topup' | 'spend' | 'order_refund' | 'topup_refund' | 'chargeback_clawback' | 'adjustment' | 'debt_repayment' | 'sandbox_grant';
export type CreditsTopupStatus = 'created' | 'action_required' | 'pending' | 'paid' | 'failed' | 'canceled' | 'refunded' | 'partially_refunded' | 'disputed';
/** Top-up error codes (409 unless noted; `topup_rate_limited` is 429). Body: `{ code, message }`. */
export type CreditsTopupErrorCode = 'email_verification_required' | 'wallet_frozen' | 'wallet_closed' | 'max_balance_exceeded' | 'daily_cap_exceeded' | 'monthly_cap_exceeded' | 'credits_unavailable' | 'topup_rate_limited';

export interface CreditsRequestOptions extends Pick<AxiosRequestConfig, 'signal' | 'timeout'> {}

export interface CreditsPack {
  credits: number;
  currency: string;
  /** Price in the currency's minor units. */
  amount_minor: number;
  /** US-dollar face value in cents (credits / 100 dollars). */
  usd_face_minor: number;
}

export interface CreditsLimits {
  daily_cap_credits: number;
  monthly_cap_credits: number;
  remaining_daily_credits: number;
  remaining_monthly_credits: number;
}

export interface CreditsWallet {
  environment: CreditsEnvironment;
  balance: number;
  debt: number;
  status: CreditsWalletStatus;
  spendable: boolean;
  credits_per_usd: 100;
  max_balance: number;
  minimum_pack_credits: number;
  currencies: string[];
  /** Packs priced in the requested currency (default USD). */
  packs: CreditsPack[];
  limits: CreditsLimits;
  email_verified: boolean;
  verified_email_required: boolean;
  /** Whether credits are enabled for this environment. */
  available: boolean;
  last_activity_at: string | null;
  deletion_notice: string;
}

export interface CreditsTransaction {
  id: string;
  type: CreditsTransactionType;
  /** Signed: positive adds credits, negative removes them. */
  credits: number;
  balance_after: number;
  debt_after: number;
  title: { id: string; name: string } | null;
  order_id: string | null;
  topup_id: string | null;
  description: string;
  created_at: string;
}

export interface CreditsPagination {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
  has_more_pages: boolean;
}

export interface CreditsTopup {
  id: string;
  environment: CreditsEnvironment;
  credits: number;
  currency: string;
  amount_minor: number;
  tax_minor: number;
  total_minor: number;
  status: CreditsTopupStatus;
  credits_remaining: number;
  refundable: boolean;
  created_at: string;
  paid_at: string | null;
}

export interface CreditsTopupInput {
  environment: CreditsEnvironment;
  /** One of the pack sizes from wallet()/packs(). */
  credits: number;
  currency: string;
  /** Stable 16–128 character key. Retrying with the same key returns the same top-up. */
  idempotency_key: string;
}

export interface CreditsCreatedTopup {
  topup: CreditsTopup;
  status: CreditsTopupStatus;
  /** Mount Stripe Embedded Checkout with client_secret + publishable_key, then call reconcileTopup(). */
  ui_mode: 'embedded';
  client_secret: string | null;
  publishable_key: string | null;
}

export interface CreditsRefundRequestInput {
  /** 3–2000 characters. */
  reason: string;
  topup_id?: string;
}

class Credits {
  /** The signed-in player's wallet: balance, debt, status, packs (for `currency`, default USD) and limits. Player JWT only; never from game code. */
  public static wallet(params?: { environment?: CreditsEnvironment; currency?: string }, options?: CreditsRequestOptions): AxiosPromise<Response<CreditsWallet>> {
    return Credits.call<CreditsWallet>('wallet', undefined, {}, params, options);
  }

  /** Top-up packs priced in a currency. Player JWT only; never from game code. */
  public static packs(params?: { currency?: string }, options?: CreditsRequestOptions): AxiosPromise<Response<{ currency: string; packs: CreditsPack[] }>> {
    return Credits.call<{ currency: string; packs: CreditsPack[] }>('packs', undefined, {}, params, options);
  }

  /** The player's own credit ledger, newest first. Player JWT only; never from game code. */
  public static transactions(params?: { environment?: CreditsEnvironment; page?: number; per_page?: number }, options?: CreditsRequestOptions): AxiosPromise<Response<{ transactions: CreditsTransaction[]; pagination: CreditsPagination }>> {
    return Credits.call<{ transactions: CreditsTransaction[]; pagination: CreditsPagination }>('transactions', undefined, {}, params, options);
  }

  /** The player's top-ups. Player JWT only; never from game code. */
  public static topups(params?: { environment?: CreditsEnvironment }, options?: CreditsRequestOptions): AxiosPromise<Response<{ topups: CreditsTopup[] }>> {
    return Credits.call<{ topups: CreditsTopup[] }>('topups', undefined, {}, params, options);
  }

  /**
   * Start buying a credit pack (201). Mount Stripe Embedded Checkout with the
   * returned client_secret/publishable_key, then call reconcileTopup() until the
   * status is paid, failed or canceled. Reuse the same idempotency_key on retry.
   * Player JWT on the Glitch frontend only; never from game code.
   */
  public static createTopup(data: CreditsTopupInput, options?: CreditsRequestOptions): AxiosPromise<Response<CreditsCreatedTopup>> {
    if (typeof data?.idempotency_key !== 'string' || data.idempotency_key.length < 16 || data.idempotency_key.length > 128) {
      throw new Error('A stable 16–128 character top-up idempotency_key is required. Reuse it on retry.');
    }
    return Credits.call<CreditsCreatedTopup>('createTopup', data, {}, undefined, options);
  }

  /** One of the player's top-ups. Player JWT only; never from game code. */
  public static topup(topup_id: string, options?: CreditsRequestOptions): AxiosPromise<Response<{ topup: CreditsTopup }>> {
    return Credits.call<{ topup: CreditsTopup }>('topup', undefined, { topup_id }, undefined, options);
  }

  /** Ask the server to check the payment after embedded checkout completes. Never creates another charge. Player JWT only. */
  public static reconcileTopup(topup_id: string, options?: CreditsRequestOptions): AxiosPromise<Response<{ topup: CreditsTopup }>> {
    return Credits.call<{ topup: CreditsTopup }>('reconcileTopup', {}, { topup_id }, undefined, options);
  }

  /** Player asks Glitch support to review a refund (201). Only Glitch support/finance can execute it; developers cannot refund top-ups. */
  public static requestRefund(data: CreditsRefundRequestInput, options?: CreditsRequestOptions): AxiosPromise<Response<{ id: string; status: 'requested' }>> {
    return Credits.call<{ id: string; status: 'requested' }>('requestRefund', data, {}, undefined, options);
  }

  /** Sandbox only, title administrators only: add 1–10000 test credits to your own sandbox wallet (201). */
  public static sandboxGrant(data: { credits: number }, options?: CreditsRequestOptions): AxiosPromise<Response<{ wallet: CreditsWallet }>> {
    return Credits.call<{ wallet: CreditsWallet }>('sandboxGrant', data, {}, undefined, options);
  }

  private static call<T>(route: string, data?: object, ids: Record<string, string> = {}, params?: object, options?: CreditsRequestOptions): AxiosPromise<Response<T>> {
    const replacements: Record<string, string> = {};
    for (const [key, value] of Object.entries(ids)) {
      if (!value || !/^[A-Za-z0-9_.:-]+$/.test(value) || value === '.' || value === '..') throw new Error(`Invalid credits route identifier: ${key}`);
      replacements[key] = encodeURIComponent(value);
    }
    return Requests.processRoute<T>(CreditsRoute.routes[route], data, replacements, params as Record<string, any> | undefined, {
      signal: options?.signal, timeout: options?.timeout,
      // The wallet belongs to the authenticated player, not a community.
      excludeCommunityContext: true,
    });
  }
}

export default Credits;
