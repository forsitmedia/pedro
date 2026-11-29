/** The private analytics page at /admin. Self-contained: the numbers come from /api/admin/stats (password-protected). */
export const ADMIN_HTML = /* html */ `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Pedro · Analytics</title>
<link rel="icon" href="/favicon.svg" />
<style>
  :root {
    --bg: #0c231b; --panel: #133428; --line: rgba(255,255,255,0.08);
    --ink: #f3efe2; --ink2: #b9c7bd; --muted: #7f9688; --accent: #f4c430; --track: rgba(255,255,255,0.07);
    --good: #4ade80;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif; }
  .wrap { width: min(1100px, 100%); margin: 0 auto; padding: max(16px, env(safe-area-inset-top)) 16px 40px; }
  header { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
  header img { width: 36px; height: 36px; }
  h1 { margin: 0; font-size: 1.35rem; flex: 1; }
  h1 small { color: var(--muted); font-weight: 500; font-size: 0.85rem; margin-left: 6px; }
  .seg { display: inline-flex; background: var(--panel); border-radius: 999px; padding: 3px; border: 1px solid var(--line); }
  .seg button { border: 0; background: none; color: var(--ink2); font: inherit; font-size: 0.85rem; font-weight: 700; padding: 6px 12px; border-radius: 999px; cursor: pointer; }
  .seg button.on { background: var(--accent); color: #1a1206; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 14px; }
  .tile { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; }
  .tile b { display: block; font-size: 1.9rem; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .tile span { color: var(--ink2); font-size: 0.85rem; }
  .tile small { display: block; color: var(--muted); font-size: 0.75rem; margin-top: 2px; }
  .live { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--good); margin-right: 6px; box-shadow: 0 0 0 3px rgba(74,222,128,0.2); }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 18px; padding: 16px; min-width: 0; }
  .card.wide { grid-column: 1 / -1; }
  .card h2 { margin: 0 0 2px; font-size: 1rem; }
  .card p.sub { margin: 0 0 12px; color: var(--muted); font-size: 0.8rem; }
  .chart { position: relative; }
  .chart svg { display: block; width: 100%; height: 220px; overflow: visible; }
  .chart .tick { fill: var(--muted); font-size: 11px; }
  .chart .grid-line { stroke: var(--line); stroke-width: 1; }
  .chart rect.bar { fill: var(--accent); }
  .chart rect.bar.dim { opacity: 0.35; }
  .chart rect.hit { fill: transparent; cursor: default; }
  .tip { position: absolute; pointer-events: none; background: #061510; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; font-size: 0.8rem; white-space: nowrap; transform: translate(-50%, -100%); opacity: 0; transition: opacity 0.1s; }
  .tip b { color: var(--ink); }
  .tip span { color: var(--ink2); display: block; }
  .rows { display: flex; flex-direction: column; gap: 8px; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; align-items: center; font-size: 0.9rem; }
  .row .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .val { font-variant-numeric: tabular-nums; color: var(--ink2); }
  .row .val em { color: var(--muted); font-style: normal; font-size: 0.8em; margin-left: 4px; }
  .row .barline { grid-column: 1 / -1; height: 6px; border-radius: 3px; background: var(--track); overflow: hidden; }
  .row .barline i { display: block; height: 100%; background: var(--accent); border-radius: 3px; }
  .empty { color: var(--muted); font-size: 0.85rem; padding: 8px 0; }
  .kv { display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; font-size: 0.9rem; }
  .kv span { color: var(--ink2); }
  .kv b { font-variant-numeric: tabular-nums; text-align: right; }
  .login { max-width: 360px; margin: 18vh auto 0; background: var(--panel); border: 1px solid var(--line); border-radius: 20px; padding: 24px; text-align: center; }
  .login img { width: 56px; }
  .login input { width: 100%; margin: 14px 0 10px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--line); background: #0a1d16; color: var(--ink); font: inherit; }
  .login button, .btn { width: 100%; padding: 12px; border: 0; border-radius: 999px; background: var(--accent); color: #1a1206; font: inherit; font-weight: 800; cursor: pointer; }
  .err { color: #ff8a98; font-size: 0.85rem; min-height: 1.2em; margin: 6px 0 0; }
  .foot { color: var(--muted); font-size: 0.75rem; margin-top: 18px; text-align: center; }
  .link { background: none; border: 0; color: var(--muted); font: inherit; font-size: 0.75rem; text-decoration: underline; cursor: pointer; }
  table.sr { position: absolute; left: -9999px; }
</style>
</head>
<body>
<div id="app"></div>
<script>
const $ = (s) => document.querySelector(s);
const KEY = 'pedro.adminKey';
let days = Number(localStorage.getItem('pedro.adminDays')) || 30;
const nf = new Intl.NumberFormat();
const regionName = (() => { try { return new Intl.DisplayNames([navigator.language || 'en'], { type: 'region' }); } catch { return null; } })();
const langName = (() => { try { return new Intl.DisplayNames([navigator.language || 'en'], { type: 'language' }); } catch { return null; } })();
const flag = (cc) => /^[A-Z]{2}$/.test(cc) && cc !== 'XX' ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : '🌐';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function login(msg) {
  $('#app').innerHTML = '<form class="login"><img src="/favicon.svg" alt=""><h1>Pedro analytics</h1><input type="password" placeholder="Password" autocomplete="current-password" required><button>Open</button><p class="err">' + esc(msg || '') + '</p></form>';
  const f = $('form');
  f.onsubmit = (e) => { e.preventDefault(); localStorage.setItem(KEY, f.querySelector('input').value); load(); };
  f.querySelector('input').focus();
}

async function load() {
  const key = localStorage.getItem(KEY);
  if (!key) return login();
  let res;
  try { res = await fetch('/api/admin/stats?days=' + days, { headers: { 'x-admin-key': key } }); } catch { return login('Network error — try again.'); }
  if (res.status === 401) { localStorage.removeItem(KEY); return login('Wrong password.'); }
  if (res.status === 503) return login('The admin password is not set on the server yet.');
  if (!res.ok) return login('Something went wrong (' + res.status + ').');
  render(await res.json());
}

function dayList(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  return out;
}

function render(data) {
  const rows = data.stats.rows;
  const lobby = data.lobby || {};
  const ds = dayList(days);
  const today = ds[ds.length - 1];
  const byDay = (metric, key = '') => { const m = new Map(); for (const r of rows) if (r.metric === metric && r.key === key) m.set(r.day, (m.get(r.day) || 0) + r.n); return m; };
  const total = (metric, key) => rows.filter((r) => r.metric === metric && (key === undefined || r.key === key)).reduce((a, r) => a + r.n, 0);
  const groups = (metric) => { const m = new Map(); for (const r of rows) if (r.metric === metric) m.set(r.key, (m.get(r.key) || 0) + r.n); return [...m].sort((a, b) => b[1] - a[1]); };
  const visitors = byDay('visitors'), visits = byDay('visits'), fresh = byDay('new');
  const evToday = (k) => (byDay('event', k).get(today) || 0);
  const lobbyDay = (list, d) => (list || []).find((x) => x[0] === d)?.[1] || 0;
  const sum = (list) => (list || []).filter((x) => x[0] >= ds[0]).reduce((a, x) => a + x[1], 0);

  const tile = (v, label, sub) => '<div class="tile"><b>' + v + '</b><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  const rangeLabel = 'last ' + days + ' days';
  const vRange = total('visitors'), visRange = total('visits');

  const listCard = (title, sub, items, fmt, limit = 8) => {
    const max = items[0]?.[1] || 1, all = items.reduce((a, x) => a + x[1], 0) || 1;
    const body = items.length
      ? items.slice(0, limit).map(([k, n]) => '<div class="row"><span class="name">' + fmt(k) + '</span><span class="val">' + nf.format(n) + '<em>' + Math.round((n / all) * 100) + '%</em></span><span class="barline"><i style="width:' + ((n / max) * 100).toFixed(1) + '%"></i></span></div>').join('')
      : '<div class="empty">No data yet.</div>';
    return '<section class="card"><h2>' + title + '</h2><p class="sub">' + sub + '</p><div class="rows">' + body + '</div></section>';
  };
  const devIcon = { phone: '📱 Phone', tablet: '📱 Tablet', desktop: '💻 Computer' };
  const entryName = { home: 'Home page', table: 'A table link (/r/…)', friend: 'A friend link (/f/…)' };

  $('#app').innerHTML =
    '<div class="wrap"><header><img src="/favicon.svg" alt=""><h1>Pedro analytics<small>UTC days</small></h1>' +
    '<div class="seg" role="group" aria-label="Period">' + [7, 30, 90].map((d) => '<button data-d="' + d + '" class="' + (d === days ? 'on' : '') + '">' + d + ' days</button>').join('') + '</div></header>' +
    '<div class="tiles">' +
      tile(nf.format(visitors.get(today) || 0), 'Visitors today', nf.format(visits.get(today) || 0) + ' visits · ' + nf.format(fresh.get(today) || 0) + ' first-time') +
      tile(nf.format(vRange), 'Visitors, ' + rangeLabel, nf.format(visRange) + ' visits · ' + nf.format(total('new')) + ' first-time') +
      tile('<span class="live"></span>' + nf.format(lobby.onlineNow || 0), 'On the site right now', 'with the home page or a table open') +
      tile(nf.format(evToday('play_local') + evToday('play_online')), 'Games started today', evToday('play_local') + ' vs computer · ' + evToday('play_online') + ' online') +
      tile(nf.format(lobby.players || 0), 'Named players (online)', nf.format(lobby.active7 || 0) + ' active this week') +
    '</div>' +
    '<div class="grid">' +
      '<section class="card wide"><h2>Visitors per day</h2><p class="sub">People who opened the site that day (each person counted once a day). Hover a bar for details.</p><div class="chart" id="chart"></div></section>' +
      listCard('Countries', 'Visitors, ' + rangeLabel, groups('visitor_country'), (k) => flag(k) + ' ' + esc((regionName && k !== 'XX' && regionName.of(k)) || 'Unknown')) +
      listCard('Devices', 'Visits, ' + rangeLabel + ' · ' + nf.format(total('app')) + ' from the app on the home screen', groups('device'), (k) => devIcon[k] || esc(k)) +
      listCard('Where they come from', 'Visits, ' + rangeLabel + ' (the site they clicked from)', groups('ref'), (k) => k === 'direct' ? 'Direct / app / WhatsApp' : esc(k)) +
      listCard('First page', 'Visits, ' + rangeLabel, groups('entry'), (k) => entryName[k] || esc(k)) +
      listCard('Languages', 'Visits, ' + rangeLabel + ' (browser language)', groups('lang'), (k) => esc((langName && langName.of(k)) || k)) +
      '<section class="card"><h2>Games</h2><p class="sub">' + rangeLabel + '</p><div class="kv">' +
        '<span>Started vs computer</span><b>' + nf.format(total('event', 'play_local')) + '</b>' +
        '<span>Finished vs computer</span><b>' + nf.format(total('event', 'finish_local')) + '</b>' +
        '<span>Online games played (per table)</span><b>' + nf.format(sum(lobby.onlineGames)) + '</b>' +
        '<span>Players who sat at an online game</span><b>' + nf.format(total('event', 'play_online')) + '</b>' +
        '<span>Rejoined a game after leaving</span><b>' + nf.format(total('event', 'rejoin')) + '</b>' +
      '</div></section>' +
      '<section class="card"><h2>Players</h2><p class="sub">People who picked a name (needed for online, friends and the ranking)</p><div class="kv">' +
        '<span>Total named players</span><b>' + nf.format(lobby.players || 0) + '</b>' +
        '<span>New, ' + rangeLabel + '</span><b>' + nf.format(sum(lobby.newPlayers)) + '</b>' +
        '<span>Active today</span><b>' + nf.format(lobby.active1 || 0) + '</b>' +
        '<span>Active in the last 7 days</span><b>' + nf.format(lobby.active7 || 0) + '</b>' +
        '<span>Active in the last 30 days</span><b>' + nf.format(lobby.active30 || 0) + '</b>' +
        '<span>Friendships</span><b>' + nf.format(lobby.friendships || 0) + '</b>' +
      '</div></section>' +
    '</div>' +
    '<p class="foot">No cookies and no IP addresses are stored — only daily counts. <button class="link" id="logout">Log out</button></p></div>';

  document.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => { days = Number(b.dataset.d); localStorage.setItem('pedro.adminDays', days); load(); }));
  $('#logout').onclick = () => { localStorage.removeItem(KEY); login(); };
  drawChart($('#chart'), ds.map((d) => ({ d, v: visitors.get(d) || 0, visits: visits.get(d) || 0, fresh: fresh.get(d) || 0, games: lobbyDay(lobby.onlineGames, d) + (byDay('event', 'play_local').get(d) || 0) })));
}

function drawChart(el, pts) {
  const W = el.clientWidth || 600, H = 220, padL = 34, padB = 22, padT = 8;
  const max = Math.max(4, ...pts.map((p) => p.v));
  const raw = max / 4, pow = Math.pow(10, Math.floor(Math.log10(raw))); const tick = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((v) => v >= raw)); const top = tick * 4;
  const cw = (W - padL) / pts.length, bw = Math.max(2, Math.min(28, cw - 3));
  const y = (v) => padT + (H - padT - padB) * (1 - v / top);
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Visitors per day">';
  for (let i = 0; i <= 4; i++) { const v = (top / 4) * i, yy = y(v); svg += '<line class="grid-line" x1="' + padL + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '"/><text class="tick" x="' + (padL - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + Math.round(v) + '</text>'; }
  const every = Math.ceil(pts.length / 7);
  pts.forEach((p, i) => {
    const x = padL + i * cw + (cw - bw) / 2, yy = y(p.v), h = Math.max(0, H - padB - yy);
    p.y = yy;
    if (p.v > 0) svg += '<path class="bar-path" fill="var(--accent)" d="M' + x + ',' + (H - padB) + 'V' + (yy + Math.min(4, h)) + 'q0,-' + Math.min(4, h) + ' ' + Math.min(4, bw / 2) + ',-' + Math.min(4, h) + 'H' + (x + bw - Math.min(4, bw / 2)) + 'q' + Math.min(4, bw / 2) + ',0 ' + Math.min(4, bw / 2) + ',' + Math.min(4, h) + 'V' + (H - padB) + 'Z"/>';
    if (i % every === 0 || i === pts.length - 1) svg += '<text class="tick" x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + p.d.slice(5).replace('-', '/') + '</text>';
    svg += '<rect class="hit" data-i="' + i + '" x="' + (padL + i * cw) + '" y="0" width="' + cw + '" height="' + (H - padB) + '"/>';
  });
  svg += '</svg><div class="tip"></div>';
  svg += '<table class="sr"><tr><th>Day</th><th>Visitors</th><th>Visits</th></tr>' + pts.map((p) => '<tr><td>' + p.d + '</td><td>' + p.v + '</td><td>' + p.visits + '</td></tr>').join('') + '</table>';
  el.innerHTML = svg;
  const tip = el.querySelector('.tip'), paths = el.querySelectorAll('.bar-path');
  el.querySelectorAll('rect.hit').forEach((r) => {
    const show = () => {
      const p = pts[+r.dataset.i];
      const d = new Date(p.d + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      tip.innerHTML = '<b>' + d + '</b><span>' + p.v + ' visitors · ' + p.visits + ' visits</span><span>' + p.fresh + ' first-time · ' + p.games + ' games</span>';
      const box = r.getBBox(), scale = el.clientWidth / (el.querySelector('svg').viewBox.baseVal.width || 1);
      tip.style.left = Math.min(el.clientWidth - 90, Math.max(90, (box.x + box.width / 2) * scale)) + 'px';
      tip.style.top = Math.max(44, p.y * scale - 8) + 'px';
      tip.style.opacity = 1;
    };
    r.addEventListener('mouseenter', show);
    r.addEventListener('touchstart', show, { passive: true });
    r.addEventListener('mouseleave', () => (tip.style.opacity = 0));
  });
}

load();
</script>
</body>
</html>`;
