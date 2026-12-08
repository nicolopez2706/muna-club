/** Google Analytics / Meta Pixel, only when the shop set their IDs in the panel. */
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...a: unknown[]) => void
    fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void; push?: unknown }
    _fbq?: unknown
  }
}

let started = ''
export function startTracking(t: { ga_id?: string; pixel_id?: string } | undefined) {
  const key = `${t?.ga_id ?? ''}|${t?.pixel_id ?? ''}`
  if (!t || key === '|' || key === started) return
  started = key
  if (t.ga_id && /^G-[A-Z0-9]+$/i.test(t.ga_id)) {
    const s = document.createElement('script')
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(t.ga_id)}`
    document.head.appendChild(s)
    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
    window.gtag('js', new Date())
    window.gtag('config', t.ga_id)
  }
  if (t.pixel_id && /^\d+$/.test(t.pixel_id)) {
    const q: unknown[] = []
    const fbq = function (...a: unknown[]) {
      q.push(a)
    } as NonNullable<Window['fbq']>
    fbq.queue = q
    fbq.loaded = true
    fbq.version = '2.0'
    window.fbq = window.fbq || fbq
    window._fbq = window.fbq
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.appendChild(s)
    window.fbq('init', t.pixel_id)
    window.fbq('track', 'PageView')
  }
}

/** page views on route changes (single-page app) */
export function trackPage(path: string) {
  window.gtag?.('event', 'page_view', { page_path: path })
  window.fbq?.('track', 'PageView')
}
