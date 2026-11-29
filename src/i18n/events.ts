import { cardName } from '../engine/cards';
import { getPlayer } from '../engine/engine';
import { subjectOf, type MsgArg } from '../engine/messages';
import type { Card, GameEvent, GameState } from '../engine/types';
import { getLang, t, translate } from '.';
import { LANGS } from './langs';

/** "Joker" in the player's language; other cards are the same everywhere (7♠, K♥). */
export const cardLabel = (c: Card) => (c.rank === 0 ? t('Joker') : cardName(c));

/** Nobody typed a name: the player is called "You" (in any of our languages). */
export const isDefaultYou = (name: string) => name === 'You' || LANGS.some((l) => translate(l.id, 'You') === name);

const VERBS: Record<string, string> = {
  draws: 'draw',
  discards: 'discard',
  keeps: 'keep',
  takes: 'take',
  throws: 'throw',
  shuffles: 'shuffle',
  swaps: 'swap',
  peeks: 'peek',
  calls: 'call',
  starts: 'start',
  has: 'have',
  "doesn't": "don't",
};

/** English sentences are written in third person; fix the grammar when the human is literally called "You". */
function youify(text: string): string {
  let out = text.replace(/^You's\b/, 'Your').replace(/\bYou's\b/g, 'your').replace(/\bYou was\b/g, 'you were');
  if (out.startsWith('You ')) {
    out = out.replace(/^You ([\w']+)/, (m, verb: string) => (VERBS[verb] ? `You ${VERBS[verb]}` : m));
    out = out.replace(/\btheir\b/g, 'your');
    out = out.replace(/ and (discards|throws|takes|swaps) /, (_m, v: string) => ` and ${VERBS[v] ?? v} `);
  }
  return out;
}

/** One line of the move history, in the player's language. */
export function eventText(e: GameEvent, s: GameState, meId: string): string {
  const me = getPlayer(s, meId);
  const youMode = !!me && isDefaultYou(me.name);
  const lang = getLang();
  if (!e.msg) return e.text;
  const { k, a = {} } = e.msg;
  const val = (v: MsgArg): string => {
    if (typeof v !== 'object') return String(v);
    if ('c' in v) return cardLabel(v.c);
    if (youMode && v.p === meId) return lang === 'en' ? 'You' : t('you');
    return getPlayer(s, v.p)?.name ?? '?';
  };
  const params = Object.fromEntries(Object.entries(a).map(([key, v]) => [key, val(v)]));
  if (lang === 'en') return youMode ? youify(translate('en', k, params)) : translate('en', k, params);
  // "You draw from the deck": each language has its own sentence for when it's you.
  const subj = subjectOf(k);
  const who = subj ? a[subj] : undefined;
  const actorIsMe = youMode && typeof who === 'object' && 'p' in who && who.p === meId;
  return actorIsMe ? t(`you:${k}`, params) : t(k, params);
}

/** A real Pedro call (by a player, or automatic) — not "another player also ran out of cards". */
export const isPedroCall = (e: GameEvent) => e.kind === 'pedro' && !!e.actorId && (e.msg ? e.msg.k !== '{p} has no cards left!' : e.text.includes('PEDRO'));
export const isAutoPedro = (e: GameEvent) => (e.msg ? e.msg.k.includes('automatic PEDRO') : /no cards left/.test(e.text));
