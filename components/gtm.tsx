import { headers } from 'next/headers';

/**
 * Google Tag Manager container.
 *
 * Two pieces, both required, and they go in different places:
 *
 *   <GoogleTagManager/>         first thing inside <body>
 *   <GoogleTagManagerNoscript/> immediately after it
 *
 * Google's own instruction is "as high in the page as possible". The
 * other pixels on this site load from <Analytics/> at the end of the
 * body, which is fine for them because they only need to fire once.
 * GTM is different: a tag in the container may need to run before the
 * page paints (consent, an A/B redirect), and a container loaded last
 * cannot do that.
 *
 * The snippet below is Google's published one rather than the shorter
 * `gtag.js`-style loader. The difference is the `gtm.start` push: it
 * stamps the container's start time and raises the `gtm.js` event that
 * "All Pages" triggers and every timing report are built on. A loader
 * without it does boot the container, but Page View triggers fire late
 * or not at all, and tag timings read as zero.
 *
 * The <noscript> iframe covers visitors with JavaScript disabled or
 * still blocked on a slow connection. It is a measurable slice of an
 * audience on mid-range Android over 3G, which is most of this one.
 */

/** The container Ibrahim set up for faahm.com. */
const DEFAULT_GTM_ID = 'GTM-5CKHWSS8';

/**
 * Resolve the container id at request time.
 *
 * Reading process.env here rather than at build time matches the rest
 * of the analytics code: the aaPanel deploy supplies env vars to the
 * running process, and a value baked in at `next build` would go stale
 * the first time the container changed.
 *
 * Falls back to the known container so the site is measured even if
 * nobody remembers to set the variable. Set NEXT_PUBLIC_GTM_ID to
 * `off` to turn GTM off without touching code.
 */
export function resolveGtmId(): string | null {
  // `??` alone would not do: an env file that declares the key but
  // leaves it blank yields '', which is not null, so the fallback
  // would be skipped and the site would quietly go unmeasured. An
  // empty value means "not configured" here, same as absent.
  const configured = (process.env.NEXT_PUBLIC_GTM_ID ?? '').trim();
  const raw = configured || DEFAULT_GTM_ID;

  if (raw.toLowerCase() === 'off' || raw.toLowerCase() === 'false') return null;

  // The id is interpolated into an inline <script>, so it is checked
  // against the container-id shape before it gets there. Nothing but
  // GTM-XXXX can reach the page, which closes the injection route a
  // mistyped or tampered env var would otherwise open, and catches an
  // id pasted with a stray quote before it breaks every page silently.
  if (!/^GTM-[A-Z0-9]+$/i.test(raw)) return null;

  return raw;
}

export function GoogleTagManager() {
  // Opts this component into per-request rendering so the env lookup
  // above sees the value live in the container, not the build's copy.
  headers();

  const id = resolveGtmId();
  if (!id) return null;

  return (
    <script
      dangerouslySetInnerHTML={{
        __html:
          `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':` +
          `new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],` +
          `j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=` +
          `'https://www.googletagmanager.com/gtm.js?id='+i+dl;` +
          `f.parentNode.insertBefore(j,f);` +
          `})(window,document,'script','dataLayer','${id}');`,
      }}
    />
  );
}

export function GoogleTagManagerNoscript() {
  headers();

  const id = resolveGtmId();
  if (!id) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${id}`}
        height="0"
        width="0"
        style={{ display: 'none', visibility: 'hidden' }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
