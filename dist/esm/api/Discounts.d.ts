import { AxiosPromise, AxiosRequestConfig } from 'axios';
import Response from '../util/Response';
/**
 * Game discounts: a sale on the premium price and/or every in-game item.
 * More than 20% off (21-90%), 1 to 14 days, starting now or up to 60 days ahead,
 * one per game every 2 months. Players are emailed once when the sale starts.
 */
export type DiscountState = 'upcoming' | 'active' | 'ended' | 'cancelled';
export type DiscountEmailAudience = 'players' | 'players_and_wishlisters';
export type DiscountEmailStatus = 'pending' | 'sending' | 'sent' | 'skipped' | 'failed' | 'not_requested';
export interface DiscountRequestOptions extends Pick<AxiosRequestConfig, 'signal' | 'timeout' | 'headers'> {
}
export interface DiscountInput {
    premium_percent_off?: number | null;
    microtransactions_percent_off?: number | null;
    start?: 'now' | 'scheduled';
    starts_at?: string | null;
    days: number;
    email_enabled?: boolean;
    /** players_and_wishlisters is accepted once Glitch turns the wishlist audience on. */
    email_audience?: DiscountEmailAudience;
}
export interface GameDiscount {
    id: string;
    title_id: string;
    state: DiscountState;
    premium_percent_off: number | null;
    microtransactions_percent_off: number | null;
    premium: {
        percent_off: number;
        original_price: string;
        price: string;
    } | null;
    starts_at: string;
    ends_at: string;
    days: number;
    cancelled_at: string | null;
    email_enabled: boolean;
    email_audience: DiscountEmailAudience;
    email_status: DiscountEmailStatus;
    email_skip_reason: string | null;
    email_recipient_count: number;
    email_sent_count: number;
    email_started_at: string | null;
    email_finished_at: string | null;
    created_via: 'dashboard' | 'mcp';
    created_at: string | null;
    results?: {
        emails: {
            queued: number;
            sent: number;
            skipped: number;
            failed: number;
        };
        premium_purchases: number;
        premium_revenue: string;
        gifts: number;
        in_game_orders: number;
    } | null;
}
export interface DiscountEligibility {
    eligible: boolean;
    reasons: {
        code: string;
        message: string;
    }[];
    premium: {
        eligible: boolean;
        reason: string | null;
        reference_price?: string;
    };
    microtransactions: {
        eligible: boolean;
        reason: string | null;
        product_count: number;
        sample_products?: {
            name: string;
            currency: string;
            amount_minor: number;
        }[];
    };
    next_eligible_at: string | null;
    limits: {
        min_percent: number;
        max_percent: number;
        max_days: number;
        cooldown_months: number;
        max_schedule_ahead_days: number;
        min_discounted_premium_price: number;
    };
    email: {
        available: boolean;
        wishlist_audience_available: boolean;
    };
}
export interface DiscountOverview {
    eligibility: DiscountEligibility;
    active: GameDiscount | null;
    upcoming: GameDiscount | null;
    history: GameDiscount[];
}
/** The `discount` block on a game in public API responses while a sale runs. */
export interface PublicGameDiscount {
    id: string;
    starts_at: string;
    ends_at: string;
    premium: {
        percent_off: number;
        original_price: string;
        price: string;
    } | null;
    microtransactions: {
        percent_off: number;
    } | null;
}
declare class Discounts {
    /** Eligibility, cooldown, the running and scheduled sale, and past sales with results. */
    static list(title_id: string, options?: DiscountRequestOptions): AxiosPromise<Response<DiscountOverview>>;
    /** Start a sale now or schedule it. Emails players once and starts the 2-month cooldown. */
    static create(title_id: string, data: DiscountInput, options?: DiscountRequestOptions): AxiosPromise<Response<GameDiscount>>;
    /** Change a sale that hasn't started. */
    static update(title_id: string, discount_id: string, data: Partial<DiscountInput>, options?: DiscountRequestOptions): AxiosPromise<Response<GameDiscount>>;
    /** Cancel a scheduled sale or end a running one now. */
    static end(title_id: string, discount_id: string, options?: DiscountRequestOptions): AxiosPromise<Response<GameDiscount>>;
    /** How many players the email would reach (a count only). */
    static audienceEstimate(title_id: string, params?: {
        audience?: DiscountEmailAudience;
        premium_only?: boolean | 0 | 1;
    }, options?: DiscountRequestOptions): AxiosPromise<Response<{
        audience: DiscountEmailAudience;
        count: number;
        wishlist_audience_available: boolean;
    }>>;
    /** Send the sale email to yourself (5 an hour). */
    static previewEmail(title_id: string, data: Pick<DiscountInput, 'premium_percent_off' | 'microtransactions_percent_off'> & {
        days?: number;
    }, options?: DiscountRequestOptions): AxiosPromise<Response<{
        sent_to: string;
    }>>;
}
export default Discounts;
