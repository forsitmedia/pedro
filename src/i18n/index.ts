import { Fragment, createElement, type ReactNode } from 'react';
import { getPrefs, usePrefs } from '../ui/prefs';
import type { Lang } from './langs';
import { de } from './de';
import { es } from './es';
import { fr } from './fr';
import { it } from './it';
import { pt } from './pt';

export { LANGS, type Lang } from './langs';

/**
 * Translations. The English sentence IS the key, with {placeholders} for names and numbers
 * (for example the key "{name} is playing…" with the value name = "Ana").
 * Each language file maps every English sentence to its translation (a test checks none is missing).
 * A sentence missing from a language falls back to English.
 */
export type Dict = Record<string, string>;
export type Params = Record<string, string | number>;

const DICTS: Record<Exclude<Lang, 'en'>, Dict> = { es, pt, it, de, fr };

export const getLang = (): Lang => getPrefs().lang;

/** Put the values into the {placeholders}. */
export function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export function translate(lang: Lang, src: string, params?: Params): string {
  const out = lang === 'en' ? src : (DICTS[lang][src] ?? src);
  return fill(out, params);
}

/** Translate into the player's language. */
export const t = (src: string, params?: Params) => translate(getLang(), src, params);

/** For components: re-renders when the language changes. */
export function useT() {
  const { lang } = usePrefs();
  return (src: string, params?: Params) => translate(lang, src, params);
}

/** Pick the singular or plural sentence. */
export const plural = (n: number, one: string, many: string, params?: Params) => t(n === 1 ? one : many, { n, ...params });

/**
 * A translation with a bit of markup: `<b>bold</b>`, and any tag you pass in `tags`
 * (`<red>♥</red>` → tags.red(children), `<fire/>` → tags.fire()).
 */
export function rich(src: string, params?: Params | null, tags: Record<string, (children: ReactNode) => ReactNode> = {}): ReactNode {
  const text = t(src, params ?? undefined);
  const all: Record<string, (c: ReactNode) => ReactNode> = { b: (c) => createElement('b', null, c), i: (c) => createElement('i', null, c), ...tags };
  let key = 0;
  const parse = (s: string): ReactNode[] => {
    const out: ReactNode[] = [];
    const re = /<(\w+)\/>|<(\w+)>([\s\S]*?)<\/\2>/g;
    let last = 0;
    for (let m = re.exec(s); m; m = re.exec(s)) {
      if (m.index > last) out.push(s.slice(last, m.index));
      const name = m[1] ?? m[2];
      const fn = all[name];
      const inner = m[1] ? null : parse(m[3]);
      out.push(createElement(Fragment, { key: key++ }, fn ? fn(inner) : inner));
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
  };
  return createElement(Fragment, null, ...parse(text));
}

/* ───────────── messages from the server (always written in English) ───────────── */

/** Server messages with a name or number inside: matched against these, then translated. */
const SERVER_TEMPLATES = [
  'You and {name} are now friends!',
  "{name} can't play right now.",
  "You're already friends with {name}.",
  'You already asked {name} — waiting for an answer.',
  'You can have up to {n} friends.',
  'Friend request sent to {name}.',
  '{name} is already at your table.',
  "{name} isn't online right now.",
  '{name} is in the middle of a game.',
  'You already asked {name} — give them a moment.',
  'Invite sent to {name}!',
];

const TEMPLATE_RES = SERVER_TEMPLATES.map((tpl) => {
  const keys: string[] = [];
  const body = tpl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{(\w+)\\\}/g, (_m, k: string) => {
    keys.push(k);
    return '(.+?)';
  });
  return { tpl, keys, re: new RegExp(`^${body}$`) };
});

/** A message the server sent in English, in the player's language. */
export function tServer(message: string): string {
  const lang = getLang();
  if (lang === 'en') return message;
  if (DICTS[lang][message]) return DICTS[lang][message];
  for (const { tpl, keys, re } of TEMPLATE_RES) {
    const m = re.exec(message);
    if (m) return translate(lang, tpl, Object.fromEntries(keys.map((k, i) => [k, m[i + 1]])));
  }
  return message;
}

/** Every sentence the server can send (so the completeness test checks they are translated). */
export const SERVER_KEYS = SERVER_TEMPLATES;
