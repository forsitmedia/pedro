import type { Card } from './types';

/**
 * Every sentence of the move history, in English, with {placeholders}.
 * Events carry the sentence and its values, so each player's screen can show it in their own language.
 * {a} (or {p}) at the start is the player it's about, so "You draw…" can be used when it's you.
 */
export const M = {
  reshuffle: 'The deck ran out — discard pile reshuffled into a new deck.',
  penaltySlow1: '{p} takes 1 penalty card (too slow).',
  penaltyWrong1: '{p} takes 1 penalty card (wrong throw).',
  penaltyWrong: '{p} takes {n} penalty cards (wrong throw).',
  penaltyCaught1: '{p} takes 1 penalty card ({by} threw their card).',
  penaltyCaught: '{p} takes {n} penalty cards ({by} threw their card).',
  autoPedro: '{p} has no cards left — automatic PEDRO! Everyone else gets one last turn.',
  noCardsLeft: '{p} has no cards left!',
  lastCall: 'Last chance to throw a matching card!',
  lastTurn: "{p}'s last turn.",
  turn: "{p}'s turn.",
  roundOver: 'Round {round} over: {summary}.',
  deal: 'Round {round}: 4 cards dealt to everyone. Look at 2 of yours!',
  peek: '{a} looked at 2 cards.',
  start: '{a} starts.',
  pedro: '{a} calls PEDRO! This is the last round.',
  deckEmpty: 'No cards left to draw — the round ends now.',
  draw: '{a} draws from the deck.',
  takeDiscard: '{a} takes the {top} from the discard and throws away {old}.',
  swap: '{a} keeps the drawn card and discards {old}.',
  discard: '{a} discards {card}.',
  skipPower: "{a} doesn't use the power.",
  peek7: '{a} peeks at one of their own cards (7).',
  peek8: "{a} peeks at one of {t}'s cards (8).",
  swap9: '{a} swaps a card of {x} with a card of {y} (9).',
  shuffleOwn10: '{a} shuffles their own cards (10).',
  shuffle10: "{a} shuffles {t}'s cards (10).",
  slowSame: '{a} tried to throw the same {card} but {by} was faster.',
  snapOwn: '{a} throws their {card} on the {top}!',
  snapOther: "{a} throws {o}'s {card} on the {top}!",
  double: '{a} throws another {card} too — double!',
  slowOwnBy: '{a} tried to throw their {card} but {by} was faster — it goes back.',
  slowOtherBy: "{a} tried to throw {o}'s {card} but {by} was faster — it goes back.",
  slowOwn: '{a} tried to throw their {card} but was too slow — it goes back.',
  slowOther: "{a} tried to throw {o}'s {card} but was too slow — it goes back.",
  wrongOwn: '{a} tried to throw their {card} on a {top} — wrong! It goes back.',
  wrongOther: "{a} tried to throw {o}'s {card} on a {top} — wrong! It goes back.",
} as const;

/** A value in a sentence: a player (by id), a card, or plain text / a number. */
export type MsgArg = string | number | { p: string } | { c: Card };
export interface EventMsg {
  k: string;
  a?: Record<string, MsgArg>;
}

/** Sentences that start with the player it's about ({a} or {p}): they also exist as "You …" in each language. */
export const YOU_KEYS: string[] = Object.values(M).filter((k) => k.startsWith('{a} ') || k.startsWith('{p} '));
/** The placeholder of that player. */
export const subjectOf = (k: string) => (k.startsWith('{a} ') ? 'a' : k.startsWith('{p} ') ? 'p' : null);
