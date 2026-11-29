import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { M, subjectOf, YOU_KEYS } from '../engine/messages';
import { SERVER_KEYS } from '.';
import { de } from './de';
import { es } from './es';
import { fr } from './fr';
import { it as itDict } from './it';
import { pt } from './pt';

/** Every file that can show text. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/i18n\/(es|pt|it|de|fr)\.ts$/.test(p) ? [p] : [];
  });
}

const STR = /\b(?:t|tx|rich|en|tServer)\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`$]*`)/g;

/** Every English sentence the game can show (the keys of each language file). */
export function allKeys(root = join(__dirname, '../..')): string[] {
  const keys = new Set<string>();
  for (const file of [...sources(join(root, 'src')), ...sources(join(root, 'worker'))]) {
    for (const m of readFileSync(file, 'utf8').matchAll(STR)) {
      const q = m[1];
      keys.add(q[0] === '"' ? JSON.parse(q) : q.slice(1, -1).replace(/\\(['"\\])/g, '$1'));
    }
  }
  for (const k of Object.values(M)) keys.add(k);
  for (const k of YOU_KEYS) keys.add(`you:${k}`);
  for (const k of SERVER_KEYS) keys.add(k);
  return [...keys].sort();
}

const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<\/?(\w+)\/?>/g)].map((m) => m[0]).sort();

const LANGS = { es, pt, it: itDict, de, fr };

describe('translations', () => {
  const keys = allKeys();

  it('finds the sentences in the code', () => {
    expect(keys.length).toBeGreaterThan(300);
    expect(keys).toContain('Play again');
    expect(keys).toContain('you:{a} draws from the deck.');
  });

  for (const [lang, dict] of Object.entries(LANGS)) {
    it(`${lang}: every sentence is translated, with the same {placeholders} and <tags>`, () => {
      const missing = keys.filter((k) => !(k in dict));
      expect(missing, `${missing.length} missing in ${lang}`).toEqual([]);
      for (const k of keys) {
        // "You …" sentences don't need the {a} / {p} of the player: it's you.
        const subj = k.startsWith('you:') ? subjectOf(k.slice(4)) : null;
        const expected = holes(k.replace(/^you:/, '')).filter((h) => h !== subj);
        expect(holes(dict[k]).filter((h) => h !== subj), `${lang}: ${k}`).toEqual(expected);
        expect(tags(dict[k]), `${lang} tags: ${k}`).toEqual(tags(k));
      }
    });
    it(`${lang}: no leftover sentences`, () => {
      const extra = Object.keys(dict).filter((k) => !keys.includes(k));
      expect(extra).toEqual([]);
    });
  }
});
