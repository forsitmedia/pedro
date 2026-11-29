import { DurableObject } from 'cloudflare:workers';
import type { Env } from './room';

/**
 * Private site analytics: daily counters only. No IP addresses, no cookies, nothing that identifies
 * a person — just "how many, from which country, on what kind of device", per day (UTC).
 */
export class PedroStats extends DurableObject<Env> {
  private sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS daily (day TEXT, metric TEXT, key TEXT, n INTEGER, PRIMARY KEY (day, metric, key));`);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/hit') {
      const hits = (await request.json()) as [string, string][];
      const day = new Date().toISOString().slice(0, 10);
      for (const [metric, key] of hits.slice(0, 16)) {
        this.sql.exec(
          'INSERT INTO daily (day, metric, key, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, metric, key) DO UPDATE SET n = n + 1',
          day,
          metric,
          key,
        );
      }
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/summary') {
      const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30));
      const from = new Date(Date.now() - (days - 1) * 86400_000).toISOString().slice(0, 10);
      const rows = this.sql.exec<{ day: string; metric: string; key: string; n: number }>('SELECT day, metric, key, n FROM daily WHERE day >= ? ORDER BY day', from).toArray();
      return Response.json({ from, rows });
    }
    return new Response('Not found', { status: 404 });
  }
}

const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram|discord/i;
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[^\w.\-:/ ]/g, '').slice(0, n) : '');

/** One page view from the site (`/api/hit`): turn it into a few daily counters. */
export async function recordHit(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (BOTS.test(request.headers.get('user-agent') ?? '')) return new Response(null, { status: 204 });
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 600) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const hits: [string, string][] = [];
  if (body.t === 'visit') {
    const country = (request.cf?.country as string | undefined) ?? 'XX';
    hits.push(['visits', ''], ['country', clip(country, 2)]);
    if (body.daily) hits.push(['visitors', ''], ['visitor_country', clip(country, 2)]);
    if (body.first) hits.push(['new', '']);
    const device = clip(body.device, 10);
    if (['phone', 'tablet', 'desktop'].includes(device)) hits.push(['device', device]);
    if (body.app) hits.push(['app', '']);
    const lang = clip(body.lang, 2).toLowerCase();
    if (lang) hits.push(['lang', lang]);
    const ref = clip(body.ref, 60).toLowerCase();
    hits.push(['ref', ref || 'direct']);
    const entry = clip(body.entry, 10);
    if (['home', 'table', 'friend'].includes(entry)) hits.push(['entry', entry]);
  } else if (body.t === 'event') {
    const name = clip(body.name, 20);
    if (['play_local', 'play_online', 'finish_local', 'finish_online', 'rejoin'].includes(name)) hits.push(['event', name]);
  }
  if (!hits.length) return new Response(null, { status: 204 });
  return env.STATS.get(env.STATS.idFromName('main')).fetch('https://stats/hit', { method: 'POST', body: JSON.stringify(hits) });
}
