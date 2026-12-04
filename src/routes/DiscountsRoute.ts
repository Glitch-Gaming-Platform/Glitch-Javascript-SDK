import Route from './interface';
import HTTP_METHODS from '../constants/HttpMethods';

class DiscountsRoute {
  public static routes: { [key: string]: Route } = {
    list: { url: '/titles/{title_id}/discounts', method: HTTP_METHODS.GET },
    create: { url: '/titles/{title_id}/discounts', method: HTTP_METHODS.POST },
    update: { url: '/titles/{title_id}/discounts/{discount_id}', method: HTTP_METHODS.PUT },
    end: { url: '/titles/{title_id}/discounts/{discount_id}/end', method: HTTP_METHODS.POST },
    audienceEstimate: { url: '/titles/{title_id}/discounts/audience-estimate', method: HTTP_METHODS.GET },
    previewEmail: { url: '/titles/{title_id}/discounts/preview-email', method: HTTP_METHODS.POST },
  };
}

export default DiscountsRoute;
