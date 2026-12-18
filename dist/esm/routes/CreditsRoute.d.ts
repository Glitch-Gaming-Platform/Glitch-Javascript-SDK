import Route from './interface';
/**
 * Glitch Credits player-wallet routes (user JWT only). There is deliberately no
 * spend/debit route: credits are spent only through the Glitch-hosted checkout.
 */
declare class CreditsRoute {
    static routes: {
        [key: string]: Route;
    };
}
export default CreditsRoute;
