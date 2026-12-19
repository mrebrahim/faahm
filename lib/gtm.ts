/**
 * Google Tag Manager bridge.
 *
 * Every conversion the site already reports to GA4 / Meta / TikTok is
 * ALSO pushed here, onto `window.dataLayer`, so the same moment is
 * visible to GTM without another round of code changes. Adding a tag
 * in the GTM UI is then the only step: the data is already arriving.
 *
 * `dataLayer` is a plain array. Pushing to it when no container is
 * loaded costs nothing and breaks nothing, so these calls are
 * unconditional — the site does not need to know whether GTM is on.
 *
 * gtag.js uses this same array, which is the normal way the two live
 * side by side: gtag reads the `arguments`-shaped entries it wrote
 * itself and ignores the plain objects pushed here.
 *
 * ──────────────────────────────────────────────────────────────────
 * DOUBLE-COUNTING, THE ONE RULE THAT MATTERS
 *
 * Each platform must be fired from ONE place, never two:
 *
 *   GA4   -> NEXT_PUBLIC_GA_MEASUREMENT_ID  **or** a GA4 tag in GTM
 *   Meta  -> NEXT_PUBLIC_FB_PIXEL_ID        **or** a Meta tag in GTM
 *   TikTok-> NEXT_PUBLIC_TIKTOK_PIXEL_ID    **or** a TikTok tag in GTM
 *
 * Setting the env var AND building the matching tag in GTM reports
 * every purchase twice. That is not a cosmetic problem: the ad
 * platforms optimise bidding on those numbers, so a doubled feed
 * spends real money against a false conversion rate.
 *
 * To hand a platform over to GTM, clear its env var and rebuild. The
 * code then stops firing it and GTM takes over cleanly.
 * ──────────────────────────────────────────────────────────────────
 */

type DataLayerWindow = Window & { dataLayer?: Record<string, unknown>[] };

/**
 * Names used on the dataLayer. Keeping them in one place means a
 * trigger built in the GTM UI can be matched against this list rather
 * than against a string someone remembered from a different file.
 *
 *   page_view       every route change, including the first paint
 *   lp_view         a landing page was opened
 *   pricing_viewed  the price block actually entered the viewport
 *   scroll_pricing  same moment on the AI Lab page, kept under its
 *                   original name so existing GA4 reports stay valid
 *   cta_click       any tracked call-to-action button
 *   faq_open        an FAQ entry was expanded
 *   view_item       a course or bundle page was opened
 *   begin_checkout  a Stripe button was tapped, or a payment page
 *                   was reached; `checkout_step` says which
 *   purchase        a payment completed
 */
export type GtmEvent =
  | 'page_view'
  | 'lp_view'
  | 'pricing_viewed'
  | 'scroll_pricing'
  | 'cta_click'
  | 'faq_open'
  | 'view_item'
  | 'begin_checkout'
  | 'purchase';

/**
 * Push one event onto the dataLayer.
 *
 * Safe to call during SSR (no-ops), before the container has loaded
 * (the array is queued and GTM drains it on start), and when no
 * container exists at all. Nothing it does can throw into the caller:
 * a failed analytics push must never take a page down with it.
 */
export function pushEvent(
  event: GtmEvent,
  params: Record<string, unknown> = {}
): void {
  if (typeof window === 'undefined') return;

  try {
    const w = window as DataLayerWindow;
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event, ...params });
  } catch {
    // Private browsing, a blocked script, a frozen object — none of
    // it is worth surfacing to a student trying to watch a lesson.
  }
}
