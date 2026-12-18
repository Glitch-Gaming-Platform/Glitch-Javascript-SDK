import Route from './interface';
import HTTP_METHODS from '../constants/HttpMethods';

/**
 * Glitch Credits player-wallet routes (user JWT only). There is deliberately no
 * spend/debit route: credits are spent only through the Glitch-hosted checkout.
 */
class CreditsRoute {
  public static routes: { [key: string]: Route } = {
    wallet: { url: '/credits/wallet', method: HTTP_METHODS.GET },
    packs: { url: '/credits/packs', method: HTTP_METHODS.GET },
    transactions: { url: '/credits/transactions', method: HTTP_METHODS.GET },
    topups: { url: '/credits/topups', method: HTTP_METHODS.GET },
    createTopup: { url: '/credits/topups', method: HTTP_METHODS.POST },
    topup: { url: '/credits/topups/{topup_id}', method: HTTP_METHODS.GET },
    reconcileTopup: { url: '/credits/topups/{topup_id}/reconcile', method: HTTP_METHODS.POST },
    requestRefund: { url: '/credits/refund-requests', method: HTTP_METHODS.POST },
    sandboxGrant: { url: '/credits/sandbox-grants', method: HTTP_METHODS.POST },
  };
}

export default CreditsRoute;
