import Response from "../util/Response";
import { AxiosPromise } from "axios";
export type AegisLicenseType = 'premium' | 'rental' | 'subscription' | 'sponsored' | 'admin' | 'trial' | 'free' | 'demo' | 'playtest' | 'none';
export interface AegisLicenseDetail {
    id: string | null;
    type: AegisLicenseType;
    source: string | null;
    status: string;
    acquired_at: string | null;
    purchased_at: string | null;
    expires_at: string | null;
    is_permanent: boolean;
    price_paid: {
        amount: string;
        currency: string;
    } | null;
}
/** Purchases that unlock a title whose full game requires a purchase. */
export type GamePurchaseType = 'premium' | 'subscription';
export interface GameAccessPolicy {
    /** True when the full game is locked until a purchase; demo/playtest builds stay free. */
    premium_purchase_required: boolean;
    /** True when an active Glitch Pass unlocks the full game on its own. */
    subscription_alone_sufficient: boolean;
    /** Purchases that unlock the full game while locked; null when no lock is active. */
    accepted_purchase_types?: GamePurchaseType[] | null;
}
export interface AegisInstallValidation {
    valid: boolean;
    reason?: string;
    code?: string;
    user_id?: string | null;
    user_name?: string;
    /** Kept for backward compatibility; inspect license.type for the exact category. */
    license_type?: string;
    license?: AegisLicenseDetail;
    access?: GameAccessPolicy;
    /** Present on PREMIUM_PURCHASE_REQUIRED responses: the purchases that unlock the full game. */
    accepted_purchase_types?: GamePurchaseType[];
    build_type?: 'production' | 'demo' | 'playtest';
    has_full_access?: boolean;
    non_revenue_build?: boolean;
    trial_time_remaining?: number | null;
    rental_time_remaining?: number | null;
    server_time?: string;
}
export interface GameMonetizationSettings {
    is_premium: boolean;
    premium_price: string | number | null;
    is_rental: boolean;
    rental_price: string | number | null;
    rental_duration_hours: number;
    is_subscription_eligible: boolean;
    /**
     * Free-to-play games: everyone plays free with ads and a Glitch subscription
     * removes the ads. Requires is_subscription_eligible and no premium or rental price.
     */
    subscription_removes_ads?: boolean;
    /**
     * Lock the production build until the player buys the game, or subscribes to
     * Glitch Pass when is_subscription_eligible is true. No free trial applies;
     * demo and playtest builds stay free. Requires a valid premium price and
     * new rentals disabled.
     */
    premium_purchase_required_for_full_game: boolean;
}
export type GameReviewRecommendation = 'recommended' | 'not_recommended' | 'neutral';
export type GameReviewSentiment = 'positive' | 'mixed' | 'negative';
export type GameReviewVoteType = 'helpful' | 'funny' | 'detailed' | 'not_helpful';
export type GameReviewReportReason = 'abuse' | 'spam' | 'off_topic' | 'manipulation' | 'hate' | 'personal_info' | 'other';
export type TitleTokenPurpose = 'install' | 'deploy' | 'hosting';
export type TitleTokenAbility = 'deployments:*' | 'deployments:create' | 'deployments:read' | 'deployments:activate' | 'hosting:*' | 'hosting:read' | 'hosting:deploy' | 'hosting:promote';
export interface CreateTitleTokenRequest {
    expires_at?: string;
    name?: string;
    purpose?: TitleTokenPurpose;
    abilities?: TitleTokenAbility[];
}
export interface TitleToken {
    id: string;
    title_id: string;
    name?: string | null;
    purpose: TitleTokenPurpose;
    token_prefix: string;
    abilities: TitleTokenAbility[];
    expires_at?: string | null;
    revoked: boolean;
    last_used_at?: string | null;
    created_at?: string;
}
export interface CreatedTitleToken {
    /** Full secret value. Returned once and never retrievable again. */
    full_token: string;
    token: TitleToken;
}
export interface GameReviewRatings {
    gameplay?: GameReviewSentiment;
    performance?: GameReviewSentiment;
    value?: GameReviewSentiment;
    content?: GameReviewSentiment;
    multiplayer?: GameReviewSentiment;
    monetization?: GameReviewSentiment;
    stability?: GameReviewSentiment;
    localization?: GameReviewSentiment;
    accessibility?: GameReviewSentiment;
}
export interface CreateGameReviewRequest {
    recommendation: GameReviewRecommendation;
    title: string;
    body: string;
    review_type?: 'first_impression' | 'full_review' | 'bug_performance_warning' | 'early_access_feedback' | 'multiplayer_community_feedback' | 'monetization_pricing_feedback' | 'changed_opinion_after_update';
    liked?: string;
    needs_work?: string;
    audience?: string;
    language?: string;
    game_version?: string;
    platform?: string;
    acquisition_type?: 'purchased' | 'free_to_play' | 'free_copy' | 'promotional_key' | 'beta_key' | 'demo' | 'external_verified';
    received_for_free?: boolean;
    early_access?: boolean;
    current_version_review?: boolean;
    main_negative_reason?: 'bugs_crashes' | 'bad_performance' | 'not_enough_content' | 'misleading_marketing' | 'price_value' | 'monetization' | 'community_toxicity' | 'developer_business_decision' | 'localization' | 'server_network' | 'gameplay_design' | 'not_my_type' | 'other';
    change_reason?: string;
    ratings?: GameReviewRatings;
}
export type UpdateGameReviewRequest = Partial<CreateGameReviewRequest>;
declare class Titles {
    /**
     * List all the Titles.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/edab2e3b061347b06c82258622d239e2
     *
     * @returns promise
     */
    static list<T>(params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Create a new title.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/storeTitle
     *
     * @param data The data to be passed when creating a title.
     *
     * @returns Promise
     */
    static create<T>(data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update a title.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/updateTitle
     *
     * @param title_id The id of the title to update.
     * @param data The data to update.
     *
     * @returns promise
     */
    static update<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /** View public title monetization settings. For mutation use authenticated title admin. */
    static getGameMonetization<T = GameMonetizationSettings>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Update publisher monetization including premium_purchase_required_for_full_game.
     * Requires a title administrator JWT; backend validates premium/subscription/rental compatibility.
     */
    static updateGameMonetization<T = GameMonetizationSettings>(title_id: string, settings: Partial<GameMonetizationSettings>): AxiosPromise<Response<T>>;
    /**
     * Retrieve the information for a single title.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/getTitleByUUID
     *
     * @param title_id The id fo the title to retrieve.
     *
     * @returns promise
     */
    static view<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Deletes a title.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/deleteTitle
     *
     * @param title_id The id of the title to delete.
     * @returns promise
     */
    static delete<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Approve a title
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/approveTitle
     *
     * @param data The data to be passed when creating a title.
     *
     * @returns Promise
     */
    static approve<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Reject a title
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/rejectTitle
     *
     * @param data The data to be passed when creating a title.
     *
     * @returns Promise
     */
    static reject<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Add a user as an administrator to a title
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/addTitleAdministrator
     *
     * @param data The data to be passed when creating a title.
     *
     * @returns Promise
     */
    static addAdministrator<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Remove a user as an administrator toa  tile
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/removeTitleAdministrator
     *
     * @param data The data to be passed when creating a title.
     *
     * @returns Promise
     */
    static removeAdministrator<T>(title_id: string, user_id: string, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
       * Updates the main image for the title using a File object.
       *
       * @see https://api.glitch.fun/api/documentation#/Titles/uploadTitleMainImage
       *
       * @param file The file object to upload.
       * @param data Any additional data to pass along to the upload.
       *
       * @returns promise
       */
    static uploadMainImageFile<T>(title_id: string, file: File, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Updates the main image for the title using a Blob.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/uploadTitleMainImage
     *
     * @param blob The blob to upload.
     * @param data Any additional data to pass along to the upload
     *
     * @returns promise
     */
    static uploadMainImageBlob<T>(title_id: string, blob: Blob, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Updates the banner image for the title using a File object.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/uploadTitleBannerImage
     *
     * @param file The file object to upload.
     * @param data Any additional data to pass along to the upload.
     *
     * @returns promise
     */
    static uploadBannerImageFile<T>(title_id: string, file: File, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Updates the banner image for the title using a Blob.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/uploadTitleBannerImage
     *
     * @param blob The blob to upload.
     * @param data Any additional data to pass along to the upload
     *
     * @returns promise
     */
    static uploadBannerImageBlob<T>(title_id: string, blob: Blob, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
    * Add media to a title.
    */
    static addMedia<T>(title_id: string, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Remove media from a title.
     */
    static removeMedia<T>(title_id: string, media_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update the ordering of media items (images, videos, etc.) for a title.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/updateMediaOrder
     *
     * @param title_id The ID of the title to update
     * @param media_order An array of objects, each containing:
     *                    - media_id: string (the UUID of the media)
     *                    - order: number (the new order/index)
     * @returns Promise containing the server response
     */
    static updateMediaOrder<T>(title_id: string, media_order: {
        media_id: string;
        order: number;
    }[]): AxiosPromise<Response<T>>;
    /**
     * Upload a CSV/Excel file containing wishlist data for a title.
     *
     * @param title_id The UUID of the title
     * @param file The CSV or Excel file
     * @param data Any additional form data, e.g. platform
     * @returns AxiosPromise
     */
    static importWishlist<T>(title_id: string, file: File | Blob, data?: Record<string, any>, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Retrieve the wishlist data for a specific title.
     *
     * @param title_id The UUID of the title
     * @param params Optional query params, e.g. { platform: 'steam', start_date: '2025-01-01', end_date: '2025-01-31'}
     * @returns AxiosPromise
     */
    static getWishlist<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
   * Create a new API token for a title.
   * Returns { full_token: string, token: TitleToken }.
   */
    static createTitleToken<T = CreatedTitleToken>(title_id: string, data?: CreateTitleTokenRequest): AxiosPromise<Response<T>>;
    /**
     * List all tokens for a title.
     */
    static listTitleTokens<T = TitleToken[]>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Revoke a specific token by ID.
     */
    static revokeTitleToken<T = TitleToken>(title_id: string, token_id: string): AxiosPromise<Response<T>>;
    /**
     * Search for Titles using Meilisearch or fallback based on the query and filters.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/searchTitles
     *
     * @param params Object of query params:
     *   - q?: string, filters?: string,
     *   - sort_by?: string, sort_order?: 'asc'|'desc',
     *   - page?: number, per_page?: number
     */
    static search<T>(params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
    * List game installs for a specific title.
    */
    static listInstalls<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * View a single game install record.
     */
    static viewInstall<T>(title_id: string, install_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Create or update a game install record.
     *
     * `user_install_id` is required. `game_build_id` is optional: send the
     * exact Glitch build UUID returned as `build_id` by a play session when it
     * is available, and omit it for external/legacy/unknown builds. Do not
     * guess a build id. `game_version`, `build_type`, `device_id`, platform,
     * device type, and operating system may be sent independently.
     */
    static createInstall<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List retention events for a specific title.
     */
    static listRetentions<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get a summary report of retention events for a specific title.
     */
    static retentionSummary<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /** Filter/group by platform, device_type, operating_system, game_version, optional game_build_id, or optional device_id. */
    static activeRetentions<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static retentionAnalysis<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /** Returns string dimensions plus labeled `builds` and `devices` options for report filters. */
    static distinctDimensions<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List sessions for a specific title, with optional filters and pagination.
     * Returns a paginated list of sessions with start/end times, session_length,
     * build/version/device snapshots, and user info. `game_build_id` and
     * `device_id` filters are optional; unattributed/unknown options are exposed
     * by distinctDimensions.
     */
    static listSessions<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get aggregated average session length data (daily/weekly/monthly) for a title.
     * Optionally filter/group by platform, device type, OS, version, exact
     * build id, or device id.
     */
    static sessionsAverage<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static sessionsHistogram<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Upload a CSV/Excel file containing daily UTM analytics for a specific title.
     *
     * @param title_id The UUID of the title
     * @param file The CSV or Excel file
     * @param data Optional form fields (if needed)
     * @param params Optional query parameters
     * @returns AxiosPromise
     */
    static importUtmAnalytics<T>(title_id: string, file: File | Blob, data?: Record<string, any>, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Retrieve the UTM analytics data for a title (paginated, filterable, sortable).
     *
     * GET /titles/{title_id}/utm
     *
     * @param title_id The UUID of the title
     * @param params Optional query params: start_date, end_date, source, device_type, sort_by, etc.
     * @returns AxiosPromise
     */
    static getUtmAnalytics<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get the web tracking token used for websites.
     *
     * GET /titles/{title_id}/webTrackingToken
     *
     * @param title_id The UUID of the title
     * @param params Optional query params:
     * @returns AxiosPromise
     */
    static getWebTrackingToken<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Analyze UTM data with optional group_by (source, campaign, medium, device_type, etc.)
     *
     * GET /titles/{title_id}/utm/analysis
     *
     * @param title_id The UUID of the title
     * @param params e.g. ?group_by=source&start_date=YYYY-MM-DD
     * @returns AxiosPromise
     */
    static analyzeUtmAnalytics<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List all chat sessions for a title.
     */
    static chatListSessions<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get a specific chat session and its messages.
     */
    static chatShowSession<T>(title_id: string, session_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Search messages across all sessions of a title.
     */
    static chatListMessages<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update a specific chat message.
     */
    static chatUpdateMessage<T>(title_id: string, message_id: string, data: object): AxiosPromise<Response<T>>;
    /**
  * List all purchase events for a specific title.
  * Matches GET /titles/{title_id}/purchases
  */
    static listPurchases<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Retrieve a single purchase record by ID.
     * Matches GET /titles/{title_id}/purchases/{purchase_id}
     */
    static viewPurchase<T>(title_id: string, purchase_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Create a new purchase record.
     * Matches POST /titles/{title_id}/purchases
     */
    static createPurchase<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get a summary of total revenue, grouped by day or purchase_type.
     * Matches GET /titles/{title_id}/purchases/summary
     */
    static purchaseSummary<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Revenue by time (daily, weekly, or monthly).
     * Matches GET /titles/{title_id}/purchases/reports/time
     */
    static purchaseRevenueByTime<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * 30-day LTV (Lifetime Value) per install.
     * Matches GET /titles/{title_id}/purchases/reports/ltv30
     */
    static purchaseLtv30<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Show breakdown of revenue per currency, with optional USD conversion.
     * Matches GET /titles/{title_id}/purchases/reports/currency
     */
    static purchaseCurrencyBreakdown<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Distribution of installs by total revenue, plus a histogram array.
     * Matches GET /titles/{title_id}/purchases/reports/install-distribution
     */
    static installRevenueDistribution<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Stats by item SKU, purchase type, and repeat purchase analysis.
     * Matches GET /titles/{title_id}/purchases/reports/item-type-stats
     */
    static itemAndPurchaseTypeStats<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
       * Bulk import access keys for a title from a CSV or Excel file.
       * The file must contain 'platform' and 'code' columns.
       *
       * @see https://api.glitch.fun/api/documentation#/Titles/importTitleKeys
       *
       * @param title_id The UUID of the title.
       * @param file The CSV or Excel file to upload.
       * @param data Optional additional form data.
       * @param params Optional query parameters.
       * @returns AxiosPromise
       */
    static importKeys<T>(title_id: string, file: File | Blob, data?: Record<string, any>, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update administrator email preferences for a title.
     *
     * @see https://api.glitch.fun/api/documentation#/Titles/updateTitleAdministrator
     *
     * @param title_id The id of the title.
     * @param user_id The id of the user/administrator.
     * @param data The preference data to update (notify_promotion_schedule_reminder_email, notify_weekly_promotion_performance_email).
     *
     * @returns Promise
     */
    static updateAdministrator<T>(title_id: string, user_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
 * List ad conversion events for a title with filtering
 */
    static listAdConversionEvents<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Retry a failed or pending ad conversion event
     */
    static retryAdConversionEvent<T>(title_id: string, event_id: string): AxiosPromise<Response<T>>;
    /**
    * List all landing pages for a specific title.
    * @param title_id The UUID of the title.
    * @param params Optional query parameters for pagination.
    */
    static listLandingPages<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Create a new landing page for a title.
     * @param title_id The UUID of the title.
     * @param data The data for the new landing page.
     */
    static createLandingPage<T>(title_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * View a specific landing page by its ID.
     * @param landing_page_id The UUID of the landing page.
     */
    static viewLandingPage<T>(landing_page_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update an existing landing page.
     * @param landing_page_id The UUID of the landing page to update.
     * @param data The new data for the landing page.
     */
    static updateLandingPage<T>(landing_page_id: string, data: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Delete a landing page.
     * @param landing_page_id The UUID of the landing page to delete.
     */
    static deleteLandingPage<T>(landing_page_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Trigger an AI translation for a landing page.
     * @param landing_page_id The UUID of the landing page.
     * @param data An object containing the target language code, e.g., { language_code: 'es' }.
     */
    static translateLandingPage<T>(landing_page_id: string, data: {
        language_code: string;
    }, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
    * Generate or regenerate AI-powered HTML content for a landing page.
    * @param landing_page_id The UUID of the landing page.
    * @param data An object containing the prompt, language_code, and privacy_mode.
    */
    static generateLandingPageAiContent<T>(landing_page_id: string, data: {
        prompt: string;
        language_code: string;
        privacy_mode: string;
    }, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Create or update a specific translation for a landing page.
     * @param landing_page_id The UUID of the landing page.
     * @param translationData The full translation object to be saved.
     */
    static saveLandingPageTranslation<T>(landing_page_id: string, translationData: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static cohorts<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
 * Get an aggregated report of ad conversion events for charting.
 */
    static getAdConversionEventsReport<T>(title_id: string, params: {
        start_date: string;
        end_date: string;
        group_by: 'platform' | 'status' | 'event_type';
        unique_clicks?: boolean;
    }): AxiosPromise<Response<T>>;
    /**
     * Get a geographical distribution report for installs.
     * @param params e.g., { group_by: 'country_code', start_date: '2025-01-01' }
     */
    static geoReport<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List and filter raw game events (telemetry).
     */
    static listEvents<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Record a single in-game action.
     *
     * Keep step_key and action_key stable. Optional step_label,
     * step_description, event_label, and event_description fields are
     * canonical display text for those keys within the title.
     */
    static createEvent<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    /**
     * Record multiple events in one request (Batching).
     * @param data { events: Array<{game_install_id, step_key, step_label?, step_description?, action_key, event_label?, event_description?, previous_step_key?, metadata?, event_timestamp?}> }
     */
    static bulkCreateEvents<T>(title_id: string, data: {
        events: object[];
    }): AxiosPromise<Response<T>>;
    /**
     * Get a summary of actions per step.
     */
    static eventSummary<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get all unique step and action keys used in this title.
     */
    static eventDistinctKeys<T>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * List all saved behavioral funnel definitions.
     */
    static listBehavioralFunnels<T>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Create and save a new behavioral funnel definition.
     * @param data { name: string, description?: string, steps: string[] }
     */
    static createBehavioralFunnel<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    /**
     * Generate the drop-off report for a specific behavioral funnel.
     * @param params { start_date?: string, end_date?: string }
     */
    static behavioralFunnelReport<T>(title_id: string, funnel_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Delete a saved behavioral funnel definition.
     */
    static deleteBehavioralFunnel<T>(title_id: string, funnel_id: string): AxiosPromise<Response<T>>;
    /**
    * Generates a presigned URL (S3 or Azure Blob) for uploading a game build ZIP.
    * PUT the ZIP to `upload_url` with exactly the returned `upload_headers`.
    */
    static getDeploymentUploadUrl<T>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Confirms the upload and starts the automated deployment/extraction process.
     * @param data { file_path: string, version_string: string, entry_point?: string }
     */
    static confirmDeployment<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    /**
     * Initializes a play session. Handles age-gating and license verification.
     * Returns the CDN URL for WASM/iFrame or Signaling URL for Pixel Streaming.
     */
    static getPlaySession<T>(title_id: string, data?: object, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List all developer payouts for a title.
     */
    static listDeveloperPayouts<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * View a specific payout record.
     */
    static viewDeveloperPayout<T>(title_id: string, payout_id: string): AxiosPromise<Response<T>>;
    /**
     * Get the total earnings and playtime summary for a title.
     */
    static getDeveloperPayoutSummary<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * The Aegis Handshake: Verify if a player is allowed to play.
     *
     * This is used by the game engine (Unity/Unreal) to confirm that the
     * current session is valid and the user has a proper license.
     *
     * @see https://api.glitch.fun/api/documentation#/Aegis%20Security/validateGameSession
     *
     * @param title_id The UUID of the game title.
     * @param install_id The UUID of the specific install/session.
     * @returns Access result with a backward-compatible license_type and exact license
     * metadata: type, status, source, acquired_at, purchased_at, expires_at and
     * verified price_paid (null when no authoritative historical price exists).
     * Production requests may return PREMIUM_PURCHASE_REQUIRED (403) with
     * accepted_purchase_types (premium and, for Glitch Pass eligible titles, subscription).
     * The caller must block gameplay when valid is false.
     */
    static validateInstall<T = AegisInstallValidation>(title_id: string, install_id: string): AxiosPromise<Response<T>>;
    /**
     * List all builds/deployments for a specific title.
     * @param title_id The UUID of the title.
     */
    static listBuilds<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List all cloud save slots for the player associated with this install.
     */
    static listSaves<T>(title_id: string, install_id: string): AxiosPromise<Response<T>>;
    /**
     * Upload game progress. The user is identified by the install_id.
     */
    static storeSave<T>(title_id: string, install_id: string, data: object): AxiosPromise<Response<T>>;
    /**
     * Resolve a conflict.
     */
    static resolveSaveConflict<T>(title_id: string, install_id: string, save_id: string, conflict_id: string, choice: 'keep_server' | 'use_client'): AxiosPromise<Response<T>>;
    /**
    * Toggle a game on the current user's wishlist.
    * If the game is not wishlisted, it will be added. If it is, it will be removed.
    *
    * @param title_id The UUID of the title.
    * @param data Optional context: { fingerprint_id?: string, short_link_click_id?: string }
    */
    static wishlistToggle<T>(title_id: string, data?: object): AxiosPromise<Response<T>>;
    /**
     * Record a self-assigned excitement score (1-5) for a wishlisted game.
     *
     * @param title_id The UUID of the title.
     * @param data { score: number } - Must be between 1 and 5.
     */
    static wishlistUpdateScore<T>(title_id: string, data: {
        score: number;
    }): AxiosPromise<Response<T>>;
    /**
     * Retrieve the current user's personal wishlist collection.
     *
     * @param params Optional pagination parameters (?page=1&per_page=25)
     */
    static myWishlists<T>(params?: Record<string, any>): AxiosPromise<Response<T>>;
    /** Look up the current user's wishlist rows for up to 100 title UUIDs. */
    static lookupMyWishlists<T>(title_ids: string[]): AxiosPromise<Response<T>>;
    /**
     * Get Wishlist Intelligence statistics for a title.
     * Includes funnel data and predictive revenue forecasting.
     * Note: Requires Title Administrator permissions.
     *
     * @param title_id The UUID of the title.
     */
    static wishlistStats<T>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Get the current user's specific wishlist for a title.
     * @param title_id The UUID of the title.
     */
    static wishlistMe<T>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Get the consolidated attribution funnel report.
     * @param title_id The UUID of the title.
     */
    static attributionFunnel<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update the status of a specific deployment build.
     * @param title_id The UUID of the title.
     * @param build_id The UUID of the build.
     * @param status The new status ('ready', 'inactive', or 'failed').
     */
    static updateBuildStatus<T>(title_id: string, build_id: string, status: string): AxiosPromise<Response<T>>;
    /**
 * Proxies a request through the backend to the matchmaker.
 * This avoids HTTPS -> HTTP mixed content blocks.
 *
 * @param title_id The UUID of the game title.
 * @returns AxiosPromise containing { signallingServer: string }
 */
    static getMatchmakerServer<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Send a session heartbeat to keep the dedicated instance claimed.
     * Called every 30s during active gameplay.
     */
    static matchmakerSessionHeartbeat<T>(title_id: string, data: {
        sessionId: string;
    }): AxiosPromise<Response<T>>;
    /**
     * Release the session (starts reclaim countdown).
     * Called on beforeunload or explicit navigation away.
     */
    static matchmakerSessionRelease<T>(title_id: string, data: {
        sessionId: string;
    }): AxiosPromise<Response<T>>;
    /**
    * Initiates a resumable multipart upload for large files.
    *
    * Declares the `azure_block` capability. When the response has `provider: 'azure'` (upload id
    * starting `azblk_`): PUT each chunk to its part URL as-is (no ETag), keep chunks within
    * `max_part_size_bytes` and the count within `max_parts`, and complete with
    * `parts: [{ PartNumber }]`. See `Glitch.util.DirectUpload.planMultipartUpload`.
    */
    static initiateMultipartUpload<T>(title_id: string, data?: object): AxiosPromise<Response<T>>;
    /**
     * Get presigned URLs for specific chunk parts (S3 UploadPart or Azure Put Block).
     */
    static getMultipartUrls<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    /**
     * Stitch together all uploaded chunks to complete the file.
     * S3: `parts: [{ PartNumber, ETag }]`. Azure (`azblk_` ids): `parts: [{ PartNumber }]`.
     */
    static completeMultipartUpload<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    static listProgressionStats<T>(title_id: string): AxiosPromise<Response<T>>;
    static createProgressionStat<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    static deleteProgressionStat<T>(title_id: string, id: string): AxiosPromise<Response<T>>;
    static listProgressionAchievements<T>(title_id: string): AxiosPromise<Response<T>>;
    static createProgressionAchievement<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    static listProgressionLeaderboards<T>(title_id: string): AxiosPromise<Response<T>>;
    static createProgressionLeaderboard<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    static listProgressionSeasons<T>(title_id: string): AxiosPromise<Response<T>>;
    static createProgressionSeason<T>(title_id: string, data: object): AxiosPromise<Response<T>>;
    /**
     * Submit a gameplay run. Updates stats and scores using the install_id for privacy.
     * @param data { idempotency_key: string, payload: { stats: {}, scores: {} } }
     */
    static submitProgressionRun<T>(title_id: string, install_id: string, data: object): AxiosPromise<Response<T>>;
    static getProgressionPlayerStats<T>(title_id: string, install_id: string): AxiosPromise<Response<T>>;
    static getProgressionPlayerAchievements<T>(title_id: string, install_id: string): AxiosPromise<Response<T>>;
    /** Compatibility alias matching the list-style naming used by the frontend. */
    static listProgressionPlayerAchievements<T>(title_id: string, install_id: string): AxiosPromise<Response<T>>;
    /**
     * View leaderboard rankings.
     * @param params Optional filters like { around_me: true, install_id: 'uuid', season_id: 'uuid' }
     */
    static getProgressionLeaderboard<T>(title_id: string, api_key: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static getTechnicalEventSummary<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get games ranked by community activity (active players).
     *
     * @param params
     *   - window: number (hours, default 24)
     *   - limit: number (default 10)
     *   - is_nsfw: 1 for adult titles only, 0 for safe titles only
     */
    static getCommunityActivity<T>(params?: {
        window?: number;
        limit?: number;
        is_nsfw?: number | boolean;
    }): AxiosPromise<Response<T>>;
    /**
     * Get games trending on social media.
     *
     * @param params
     *   - type: 'influencer' (campaigns) or 'organic' (non-paid)
     *   - window: number (hours, default 168)
     *   - limit: number (default 10)
     *   - is_nsfw: 1 for adult titles only, 0 for safe titles only
     */
    static getSocialTrending<T>(params: {
        type: 'influencer' | 'organic';
        window?: number;
        limit?: number;
        is_nsfw?: number | boolean;
    }): AxiosPromise<Response<T>>;
    /**
     * Get a personalized discovery queue of games.
     *
     * @param params
     *   - limit: number (default 12)
     *   - device_id: string (highly recommended for guest tracking)
     *   - is_nsfw: 1 for adult titles only, 0 for safe titles only
     */
    static getDiscoveryQueue<T>(params?: {
        limit?: number;
        device_id?: string;
        is_nsfw?: number | boolean;
    }): AxiosPromise<Response<T>>;
    /**
    * Get a curated, playable feed for the Swipe interface.
    * This route ensures games have builds and images, and supports seeded randomization.
    *
    * @see https://api.glitch.fun/api/documentation#/Discovery/getSwipeFeed
    *
    * @param params Object of query params:
    *   - seed?: number (For consistent randomization)
    *   - genres?: string[] (Filter by genre names)
    *   - models?: string[] (premium, rental, subscription, free)
    *   - is_nsfw?: 1 | 0 (1 for adult titles only, 0 for safe titles only)
    *   - excluded_ids?: string[] (UUIDs to skip)
    *   - page?: number
    *   - per_page?: number
    */
    static swipeFeed<T>(params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get a consolidated report of all earnings for a title, including
     * playtime payouts, direct premium purchases, and rentals (minus refunds).
     *
     * @param title_id The UUID of the title.
     * @returns AxiosPromise containing the consolidated financial data.
     */
    static getDeveloperPayoutConsolidatedSummary<T>(title_id: string): AxiosPromise<Response<T>>;
    static wishlistHistory<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static wishlistInfluencers<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static wishlistAds<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static wishlistUtms<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static wishlistConversions<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static wishlistGeo<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    static wishlistDevices<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * List public reviews for a title.
     *
     * @param title_id The UUID of the title.
     * @param params Optional filters: recommendation, language, current_version_only,
     * verified_only, platform, acquisition_type, complaint, playtime, sort, per_page.
     */
    static listReviews<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Get aggregate review scores and structured praise/complaint summaries.
     */
    static reviewSummary<T>(title_id: string, params?: {
        language?: string;
    }): AxiosPromise<Response<T>>;
    /**
     * Create the current user's review for a title. The backend verifies play/purchase eligibility.
     */
    static createReview<T>(title_id: string, data: CreateGameReviewRequest): AxiosPromise<Response<T>>;
    /**
     * View a single review, including revision history when the backend includes it.
     */
    static viewReview<T>(review_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Update the current user's review and preserve a backend revision trail.
     */
    static updateReview<T>(review_id: string, data: UpdateGameReviewRequest): AxiosPromise<Response<T>>;
    /**
     * Delete the current user's review, or a title admin's moderated review.
     */
    static deleteReview<T>(review_id: string): AxiosPromise<Response<T>>;
    /**
     * Vote on a review as helpful, funny, detailed, or not helpful.
     */
    static voteReview<T>(review_id: string, vote_type: GameReviewVoteType): AxiosPromise<Response<T>>;
    /**
     * Report a review for moderation.
     */
    static reportReview<T>(review_id: string, data: {
        reason: GameReviewReportReason;
        notes?: string;
    }): AxiosPromise<Response<T>>;
    /**
     * Create or update the title developer's official response to a review.
     */
    static respondToReview<T>(review_id: string, data: {
        body: string;
        linked_patch_note_id?: string;
        issue_marked_fixed?: boolean;
    }): AxiosPromise<Response<T>>;
    /**
     * Steam Financial API connection and sync status for a title: masked key, partner,
     * last sync times, stored sales/wishlist date ranges and pending dates.
     */
    static steamFinancialsStatus<T>(title_id: string): AxiosPromise<Response<T>>;
    /**
     * Verify a Steamworks Financial API Group key with Steam and store it (encrypted) on the title.
     * Queues a full sync unless `sync: false` is passed.
     *
     * @param data { api_key: string, sync?: boolean }
     */
    static steamFinancialsConnect<T>(title_id: string, data: {
        api_key: string;
        sync?: boolean;
    }): AxiosPromise<Response<T>>;
    /** Check a key (or the stored key when api_key is omitted) with Steam without saving anything. */
    static steamFinancialsTestKey<T>(title_id: string, data?: {
        api_key?: string;
    }): AxiosPromise<Response<T>>;
    /** Remove the stored key. Pass { purge_data: true } to also delete synced Steam financial data. */
    static steamFinancialsDisconnect<T>(title_id: string, params?: {
        purge_data?: boolean;
    }): AxiosPromise<Response<T>>;
    /**
     * Sync sales and/or wishlists from Steam. Queued by default; pass `wait: true` for a short inline run.
     *
     * @param data { datasets?: ('sales'|'wishlists')[], full?: boolean, wait?: boolean, max_dates?: number, max_days?: number, from?: string, to?: string, include_view_grants?: boolean }
     */
    static steamFinancialsSync<T>(title_id: string, data?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Report bundle built from synced Steam data: summary, sales over time and by country, region,
     * product, platform, sale type, discount and price point, key activations, revenue-share tiers,
     * wishlists over time and by country, region, language and platform, and the wishlist-to-sales funnel.
     *
     * @param params { from?: 'YYYY-MM-DD', to?: 'YYYY-MM-DD', report_keys?: string (comma separated), app_scope?: 'title'|'partner', app_id?: number, limit?: number }
     */
    static steamFinancialsReports<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Paginated Steam sales line items (every GetDetailedSales field) with product, country,
     * discount and key-request names attached.
     *
     * @param params { from?, to?, app_scope?, app_id?, page?, per_page?, country_code?, platform?, line_item_type?, package_sale_type?, currency?, packageid?, bundleid?, key_request_id?, combined_discount_id? }
     */
    static steamFinancialsSales<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /**
     * Daily Steam wishlist rows; pass dimension 'country' or 'language' for the breakdown rows.
     *
     * @param params { from?, to?, app_id?, dimension?: 'country'|'language' }
     */
    static steamFinancialsWishlists<T>(title_id: string, params?: Record<string, any>): AxiosPromise<Response<T>>;
    /** Names Steam returned with sales: package, app, bundle, discount, combined_discount, key_request, game_item, country, partner. */
    static steamFinancialsLookups<T>(title_id: string, params?: {
        kind?: string;
    }): AxiosPromise<Response<T>>;
    /** Live GetChangedDatesForPartner (nothing stored). */
    static steamFinancialsLiveChangedDates<T>(title_id: string, params?: {
        highwatermark?: string;
        include_view_grants?: boolean;
    }): AxiosPromise<Response<T>>;
    /** Live GetDetailedSales for one date and page (nothing stored). */
    static steamFinancialsLiveDetailedSales<T>(title_id: string, params: {
        date: string;
        highwatermark_id?: string;
        include_view_grants?: boolean;
    }): AxiosPromise<Response<T>>;
    /** Live GetAppWishlistReporting for one date (nothing stored). */
    static steamFinancialsLiveWishlist<T>(title_id: string, params: {
        date: string;
        app_id?: number;
    }): AxiosPromise<Response<T>>;
}
export default Titles;
