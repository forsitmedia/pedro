/**
 * Names are shown to strangers in the lobby and the ranking, so the worst words are filtered out.
 * Letters are compared after undoing the usual tricks (accents, 0→o, 1→i, $→s…).
 */
const BLOCKED = [
  // English
  'fuck', 'shit', 'cunt', 'bitch', 'dick', 'cock', 'pussy', 'whore', 'slut', 'rape', 'nigg', 'fag', 'retard', 'nazi', 'hitler', 'porn', 'penis', 'vagina', 'asshole',
  // Spanish / Argentina
  'puta', 'puto', 'pija', 'concha', 'verga', 'culiad', 'pelotud', 'boludo', 'forro', 'mierda', 'coño', 'chupala', 'trolo', 'maric', 'negr',
  // Italian / Portuguese
  'cazzo', 'stronz', 'troia', 'vaffan', 'caralho', 'porra', 'buceta',
];

function squash(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4|@/g, 'a')
    .replace(/5|\$/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-zñ]/g, '');
}

export function isRudeName(name: string): boolean {
  const s = squash(name);
  return BLOCKED.some((w) => s.includes(w.normalize('NFD').replace(/[̀-ͯ]/g, '')));
}

/** A safe display name: no control characters, at most 16 characters, nothing rude. */
export function cleanName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) : '';
  if (!name || isRudeName(name)) return 'Player';
  return name;
}

/* ───────────── chat: three levels of bad words ───────────── */

/**
 * Players swear while they play, and in Argentina and Italy a "boludo" or a "hijo de puta" is just banter.
 * So the chat has three levels:
 * - not listed: fine as it is (boludo, pelotudo, forro, gil, hdp, puta, mierda, cazzo, stronzo, vaffanculo…),
 * - SOFT: two letters hidden, still readable for a laugh ("fuck" → "f**k", "concha" → "c**cha"),
 * - HARD: slurs and hate, every letter hidden ("*******").
 *
 * Words are checked one by one after undoing the tricks (f4ck, fuuuuck, f.u.c.k), so normal words survive
 * ("peacock", "pijama"). In each list:
 * - plain entries match a word that STARTS with them ("fucking"),
 * - `*` entries match anywhere in a word ("motherfucker"),
 * - `=` entries only match the whole word.
 * To change how a word is treated, move it between the lists (or delete it to allow it).
 */
const CHAT_HARD = [
  // Racist, homophobic, ableist, Nazi, violence.
  '*nigg', 'fag', 'retard', 'rape', 'nazi', 'hitler', '=kys',
  'trolo', 'maric', 'mogolic', 'frocio', 'ricchion', '=viado', 'sieg', 'heil',
];
const CHAT_SOFT = [
  // English
  '*fuck', '*fck', 'fuk', '*shit', '*cunt', 'bitch', 'dick', 'cock', 'pussy', 'whore', 'slut', '*asshole', 'bastard', 'wank', 'twat', 'porn', '=stfu',
  // Spanish / Argentina
  'concha', 'verga', 'pija', '*culiad', '*culead', 'chupala', 'chupame', 'pajer',
  // Italian
  'troia', 'puttan', 'mignott', '=figa', '*porcodio', '*porcamadonna', '*dioporco',
  // Portuguese
  'caralho', 'buceta', '=foda', 'fodase', 'arrombad', '=porra',
];

/** Normal words that a rule above would catch. */
const CHAT_OK = new Set(['cocktail', 'cocktails', 'cockpit', 'cockroach', 'dickens', 'pijama', 'pijamas', 'shitake', 'fagiolo', 'fagioli', 'fagiano', 'siege', 'sieger']);

/** "fuck" → f+u+c+k+, so stretched words ("fuuuuck") are caught too. */
const rule = (w: string, hard: boolean) => {
  const mode = w[0] === '*' || w[0] === '=' ? w[0] : '^';
  const body = [...squash(w)].map((ch) => `${ch}+`).join('');
  return { hard, re: new RegExp(mode === '*' ? body : mode === '=' ? `^${body}$` : `^${body}`) };
};
const CHAT_RULES = [...CHAT_HARD.map((w) => rule(w, true)), ...CHAT_SOFT.map((w) => rule(w, false))];

/** squash(), keeping track of which character of the original each letter came from. */
function squashMap(word: string): { s: string; from: number[] } {
  let s = '';
  const from: number[] = [];
  [...word].forEach((ch, i) => {
    for (const c of squash(ch)) {
      s += c;
      from.push(i);
    }
  });
  return { s, from };
}

/**
 * Which characters of a word to hide: all of them for a hard word, two for a soft one
 * (the two after its first letter: f**k, s**t, c**cha, mother f**ker), or none.
 */
function maskOf(word: string): Set<number> {
  const { s, from } = squashMap(word);
  const all = new Set([...word].map((_, i) => i));
  if (!s || CHAT_OK.has(s)) return new Set();
  // Hard words win, even when a soft one matches too.
  const hit = CHAT_RULES.filter((r) => r.re.test(s)).sort((a, b) => Number(b.hard) - Number(a.hard))[0];
  if (!hit) return new Set();
  if (hit.hard) return new Set([...all].filter((i) => [...word][i].trim()));
  // Already softened by the player ("f*ck"): fine as it is.
  if (word.includes('*')) return new Set();
  const at = s.search(hit.re);
  const hide = new Set<number>();
  for (let k = at + 1; k < s.length && hide.size < 2; k++) hide.add(from[k]);
  return hide;
}

const applyMask = (word: string, hide: Set<number>) => [...word].map((ch, i) => (hide.has(i) ? '*' : ch)).join('');

/** A chat line with bad words hidden (see the levels above). The line keeps its length and shape. */
export function censor(text: string): string {
  const parts = text.split(/(\s+)/);
  for (let i = 0; i < parts.length; i++) if (parts[i].trim()) parts[i] = applyMask(parts[i], maskOf(parts[i]));
  // Single letters in a row: "f u c k" is checked as one word.
  for (let i = 0; i < parts.length; i++) {
    const run: number[] = [];
    for (let j = i; j < parts.length; j++) {
      if (!parts[j].trim()) continue;
      if ([...parts[j]].length === 1 && parts[j] !== '*') run.push(j);
      else break;
    }
    if (run.length < 3) continue;
    const hide = maskOf(run.map((j) => parts[j]).join(''));
    run.forEach((j, k) => {
      if (hide.has(k)) parts[j] = '*';
    });
    i = run[run.length - 1];
  }
  return parts.join('');
}
