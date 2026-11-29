import { ROOM_CODE_RE } from '../src/online/protocol';
import { ADMIN_HTML } from './admin';
import { PedroLobby } from './lobby';
import { PedroRoom, type Env } from './room';
import { PedroStats, recordHit } from './stats';

export { PedroLobby, PedroRoom, PedroStats };

/** Same length → compare every character, so the time taken doesn't hint at the password. */
function samePassword(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Search Console (ForSit Media account). Keep it, or the site stops being verified. */
const GOOGLE_VERIFY = 'googlef2f2fa9cdb0b3135';

/**
 * Entry point on Cloudflare: `/api/room/<CODE>/ws` connects to that room,
 * everything else is the website itself (served from ./dist).
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/room\/([^/]+)\/ws$/);
    if (m) {
      const code = m[1].toUpperCase();
      if (!ROOM_CODE_RE.test(code)) return new Response('Bad room code', { status: 400 });
      const room = env.ROOMS.get(env.ROOMS.idFromName(code));
      return room.fetch(request);
    }
    // The lobby: who's online, open tables, quick match.
    if (url.pathname === '/api/lobby' || url.pathname === '/api/lobby/ws' || url.pathname === '/api/lobby/quick') {
      return env.LOBBY.get(env.LOBBY.idFromName('main')).fetch(request);
    }
    // Private analytics: page views come in here, the /admin page reads them back with the password.
    if (url.pathname === '/api/hit') return recordHit(request, env);
    if (url.pathname === '/api/admin/stats') {
      if (!env.ADMIN_KEY) return new Response('Admin password not set', { status: 503 });
      if (!samePassword(request.headers.get('x-admin-key') ?? '', env.ADMIN_KEY)) return new Response('Unauthorized', { status: 401 });
      const days = url.searchParams.get('days') ?? '30';
      const [stats, lobby] = await Promise.all([
        env.STATS.get(env.STATS.idFromName('main')).fetch(`https://stats/summary?days=${encodeURIComponent(days)}`).then((r) => r.json()),
        env.LOBBY.get(env.LOBBY.idFromName('main')).fetch('https://lobby/internal/stats').then((r) => r.json()),
      ]);
      return Response.json({ stats, lobby }, { headers: { 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/admin' || url.pathname === '/admin/') {
      return new Response(ADMIN_HTML, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' },
      });
    }
    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    // Google Search Console ownership file: must be served at exactly this address, without a redirect.
    if (url.pathname === `/${GOOGLE_VERIFY}.html`) {
      return new Response(`google-site-verification: ${GOOGLE_VERIFY}.html`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
