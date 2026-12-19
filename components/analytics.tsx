import { headers } from 'next/headers';
import { AnalyticsRouteTracker } from './analytics-route-tracker';
import { resolveGtmId } from './gtm';

/**
 * Server component: reads tracking IDs from process.env at request time
 * and renders the GA4 / Meta Pixel / TikTok Pixel snippets. Doing the
 * env read on the server means the IDs don't need to be inlined at
 * build time — runtime-only env vars (the Coolify default) work fine.
 *
 * Uses plain <script> tags rather than next/script so the snippets are
 * guaranteed to be in the initial server-rendered HTML. Tag Assistant
 * and Meta's "Pixel Helper" inspect the static HTML for these tags;
 * next/script with afterInteractive can defer in ways that confuse
 * the inspectors even when execution is fine.
 *
 * Each pixel renders only when its ID is set; an unconfigured platform
 * is a no-op rather than a broken snippet.
 *
 * TAG MANAGER OVERLAP — read before adding a tag in the GTM UI.
 *
 * The container loads separately, from <GoogleTagManager/> in the root
 * layout, and every event these pixels receive is also pushed onto the
 * dataLayer by lib/gtm.ts. That means a platform fired from here can
 * ALSO be fired from a GTM tag, and then each conversion is counted
 * twice. Doubled numbers are not just untidy: Meta and TikTok bid on
 * them, so the spend follows a conversion rate that is not real.
 *
 * One source per platform. To move GA4, Meta or TikTok into GTM, clear
 * its env var below and rebuild — the snippet disappears, the dataLayer
 * push stays, and the GTM tag becomes the only sender.
 */
export function Analytics() {
  // headers() opts this component into per-request rendering, so the env
  // lookup below picks up the value that's live in the container right
  // now (runtime), not the value baked in at `next build`.
  headers();

  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const fbId = process.env.NEXT_PUBLIC_FB_PIXEL_ID;
  const ttId = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID;

  return (
    <>
      {gaId && (
        <>
          <script
            async
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
          />
          <script
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = gtag;
                gtag('js', new Date());
                gtag('config', '${gaId}', { send_page_view: true });
              `,
            }}
          />
        </>
      )}

      {fbId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${fbId}');
              fbq('track', 'PageView');
            `,
          }}
        />
      )}

      {ttId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `
              !function (w, d, t) {
                w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
                ttq.load('${ttId}');
                ttq.page();
              }(window, document, 'ttq');
            `,
          }}
        />
      )}

      {clarityId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${clarityId}");
            `,
          }}
        />
      )}

      {/* Also rendered for a GTM-only setup: the tracker pushes every
          route change onto the dataLayer regardless of which pixels
          are configured, so turning the three env vars off and letting
          Tag Manager own the tags still yields a full pageview stream. */}
      {(gaId || fbId || ttId || resolveGtmId()) && (
        <AnalyticsRouteTracker hasGa={!!gaId} hasFb={!!fbId} hasTt={!!ttId} />
      )}
    </>
  );
}
