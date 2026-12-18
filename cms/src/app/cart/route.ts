// "/cart": the cart (public/js/cart.js). The page itself contains no personal data – the items
// live in the visitor's browser – so it is cached like the other pages.
import { escapeHtml } from '@/shared/html'
import { renderStaticPage } from '@/web/static-page'
import { SITE_NAME } from '@/shared/site-identity'
import { shippingCountries } from '@/domain/shop/pricing'
import { toShopSettings } from '@/services/shop/settings'
import { htmlParagraphs } from '@/web/site-settings'

export const dynamic = 'force-dynamic'

export async function GET() {
  return renderStaticPage({
    template: 'cart.html',
    path: '/cart',
    twitterCard: 'summary',
    title: `Cart – ${SITE_NAME}`,
    description: `Your cart at ${SITE_NAME}: prints of the photos in the exhibitions.`,
    robots: 'noindex, follow',
    values: (site) => {
      const settings = toShopSettings(site)

      return {
        shopOpen: settings.enabled ? 'true' : 'false',
        countriesJson: JSON.stringify(shippingCountries(settings)),
        vatNote: settings.vatNote,
        sellerName: site.operatorName?.trim() || SITE_NAME,
        shopNote: htmlParagraphs(settings.shopNote),
        manufacturer: settings.manufacturer.replace(/\n/g, ', '),
        safetyInformation: settings.safetyInformation
          ? `<p><strong>Safety information:</strong> ${escapeHtml(settings.safetyInformation)}</p>`
          : '',
      }
    },
  })
}
