/**
 * Tiny, private page counter for the /admin page. No cookies and nothing personal: the server only
 * keeps daily counts (country comes from Cloudflare, never an IP address).
 */
type Event = 'play_local' | 'play_online' | 'finish_local' | 'finish_online' | 'rejoin';

function send(body: object) {
  if (import.meta.env.DEV) return; // the local dev server has no stats endpoint
  try {
    const data = JSON.stringify(body);
    if (navigator.sendBeacon?.('/api/hit', new Blob([data], { type: 'application/json' }))) return;
    void fetch('/api/hit', { method: 'POST', body: data, keepalive: true }).catch(() => {});
  } catch {
    /* never let counting break the game */
  }
}

/** Once per browser session: a visit (and, once a day, a visitor). */
export function trackVisit() {
  try {
    if (sessionStorage.getItem('pedro.visit')) return;
    sessionStorage.setItem('pedro.visit', '1');
    const today = new Date().toISOString().slice(0, 10);
    const daily = localStorage.getItem('pedro.seenDay') !== today;
    const first = !localStorage.getItem('pedro.seenDay');
    localStorage.setItem('pedro.seenDay', today);
    const coarse = matchMedia('(pointer: coarse)').matches;
    const device = !coarse ? 'desktop' : Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'phone';
    let ref = '';
    try {
      const host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      if (host && host !== location.hostname) ref = host;
    } catch {
      /* no referrer */
    }
    const path = location.pathname;
    const entry = path.startsWith('/r/') ? 'table' : path.startsWith('/f/') ? 'friend' : 'home';
    const app = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    send({ t: 'visit', daily, first, device, ref, entry, app, lang: (navigator.language || '').slice(0, 2) });
  } catch {
    /* storage blocked: skip */
  }
}

export function trackEvent(name: Event) {
  send({ t: 'event', name });
}
