import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { powerOf, rankLabel } from '../engine/cards';
import { t as tx, tServer } from '../i18n';
import { cardLabel, eventText, isAutoPedro, isDefaultYou, isPedroCall } from '../i18n/events';
import { currentPlayer, getPlayer, handCount, isPlayPhase, topDiscard } from '../engine/engine';
import type { Action, Card, EventKind, GameState, Player, PowerRank, SlotRef } from '../engine/types';
import type { GameConnection } from '../game/connection';
import { isHidden } from '../engine/view';
import { CardView } from './CardView';
import { flightsFor, FlightView, heldKey, measure, slotKey, type Flight, type Rect } from './flights';
import { Rules } from './Rules';
import { RoundReveal } from './RoundReveal';
import { gridPos } from './layout';
import { getPrefs, setPrefs, usePrefs } from './prefs';
import { trackEvent } from '../analytics';
import { Icon, IconButton } from './art/Icon';
import { Avatar, avatarFor } from './art/Avatar';
import { SettingsPanel } from './Personalize';
import { play, playReaction } from './sound';
import { ReactionBar, ReactionPop, REACTION_MS } from './Reactions';
import type { Reaction } from '../online/protocol';
import { BUBBLE_MS, ChatBubble, ChatPanel } from './Chat';
import { en } from '../i18n/mark';
import { useLobby } from '../online/lobby';

type Tone = 'info' | 'good' | 'bad' | 'big' | 'error';
interface Toast {
  id: number;
  text: string;
  tone: Tone;
}

type DragSrc =
  | { kind: 'slot'; ref: SlotRef; card: Card; faceUp: boolean }
  | { kind: 'held'; card: Card }
  | { kind: 'deck' }
  | { kind: 'discard'; card: Card };

interface DragState {
  src: DragSrc;
  x: number;
  y: number;
  w: number;
  over: string | null;
}

const TOAST_TONE: Partial<Record<EventKind, Tone>> = {
  pedro: 'big',
  snap: 'good',
  snapWrong: 'bad',
  snapSlow: 'bad',
  reshuffle: 'info',
  lastCall: 'big',
  power: 'info',
};

const keyOfRef = (r: SlotRef) => slotKey(r.playerId, r.slot);

const systemReducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let toastSeq = 0;

export function GameTable({
  game,
  onRestart,
  onExit,
  restartLabel = tx('Play again'),
  leaveNote = tx('This game against the computer will end.'),
  online = false,
}: {
  game: GameConnection;
  onRestart: () => void;
  onExit: () => void;
  restartLabel?: string;
  /** What happens to the game if you leave now (shown in the "Leave the game?" question). */
  leaveNote?: string;
  /** Online table (for the private site stats). */
  online?: boolean;
}) {
  const HUMAN_ID = game.meId;
  const s = useSyncExternalStore(game.subscribe, game.getState);
  const prefs = usePrefs();
  const lobbyMe = useLobby().me;
  const reducedMotion = () => !prefs.animations || systemReducedMotion();
  const me = getPlayer(s, HUMAN_ID)!;
  const cur = currentPlayer(s);
  const [now, setNow] = useState(Date.now());
  /** Your turn only "arrives" once the previous player's animations are over. */
  const [gate, setGate] = useState<{ until: number; actorId: string }>({ until: 0, actorId: '' });
  const gated = now < gate.until && cur.id === HUMAN_ID;
  const myTurn = isPlayPhase(s) && cur.id === HUMAN_ID && !gated;
  const shownCurId = gated ? gate.actorId : cur.id;
  const lastCall = s.phase === 'lastCall';
  const canThrow = (isPlayPhase(s) || lastCall) && s.discard.length > 0;
  const held = myTurn && s.phase === 'drawn' ? s.drawn : null;
  /** Power I can use right now by tapping a target (drawn power card, or already discarded). */
  /**
   * Holding a drawn power card: first choose — use its power, or keep the card (swap it into your hand).
   * Tapping one of your cards would otherwise be ambiguous (7: peek or swap?).
   */
  const [heldMode, setHeldMode] = useState<'ask' | 'power' | 'swap'>('ask');
  const heldIsPower = !!held && !!powerOf(held);
  useEffect(() => setHeldMode('ask'), [held?.id]);
  const activePower: PowerRank | null =
    held && heldIsPower && heldMode === 'power' ? powerOf(held) : myTurn && s.phase === 'power' ? s.pendingPower : null;
  const choosing = heldIsPower && heldMode === 'ask';

  const [takeMode, setTakeMode] = useState(false);
  const [nineFirst, setNineFirst] = useState<SlotRef | null>(null);
  const [peekSel, setPeekSel] = useState<number[]>([]);
  const [reveals, setReveals] = useState<Record<string, number>>({});
  const [flashes, setFlashes] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // Private site stats: one "finished" per game you see through to the end.
  useEffect(() => {
    if (s.phase === 'gameOver') trackEvent(online ? 'finish_online' : 'finish_local');
  }, [s.phase === 'gameOver']);
  const toggleMusic = () => {
    const now = getPrefs();
    setPrefs({ musicStyle: now.musicStyle === 'off' ? now.musicPick : 'off' });
  };
  /** Leaving mid-game asks first: one stray tap on Home shouldn't throw a game away. */
  const requestExit = () => {
    if (s.phase === 'gameOver') onExit();
    else setConfirmLeave(true);
  };
  const [flights, setFlights] = useState<Flight[]>([]);
  const [hidden, setHidden] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<DragState | null>(null);
  /** Cards someone else is peeking at (7/8): lifted and tilted towards the peeker. */
  const [peeks, setPeeks] = useState<Record<string, { until: number; ax: number; ay: number; px: number; py: number; by: string }>>({});
  /** Players whose hand is being shuffled by a 10. */
  const [shuffles, setShuffles] = useState<Record<string, number>>({});
  /** Recent penalties per player (seat shakes + "+2 cards" badge). */
  const [penalties, setPenalties] = useState<Record<string, { until: number; n: number; why: string }>>({});
  /** Cards that were wrongly thrown and came back (red glow, face-up). */
  const [rejected, setRejected] = useState<Record<string, number>>({});
  /** A card was just burned (thrown correctly): flames on the pile. */
  const [burnAt, setBurnAt] = useState<{ from: number; until: number } | null>(null);
  /** Someone called Pedro: big announcement across the table. */
  const [pedroSplash, setPedroSplash] = useState<{ until: number; title: string; sub: string } | null>(null);
  // Only react to events that happen from now on: after a refresh or rejoin,
  // old ones (like the peek at the start) must not be replayed.
  const lastSeen = useRef(s.phase === 'peek' && !s.peeked[game.meId] ? 0 : s.seq);
  /** Faces of cards we've legitimately seen (online, face-down cards arrive blank). */
  const faces = useRef<Record<string, Card>>({});
  const learn = (c: Card | null | undefined) => {
    if (c && !isHidden(c)) faces.current[c.id] = c;
  };
  for (const c of s.discard) learn(c);
  learn(s.drawn);
  for (const p of s.players) for (const c of p.hand) learn(c);
  for (const e of s.events) {
    learn(e.card);
    for (const r of e.reveal?.cards ?? []) learn(r.card);
  }
  const faceOf = (c: Card): Card => (isHidden(c) ? (faces.current[c.id] ?? c) : c);
  const deadlineMs = game.getTurnDeadline();
  const deadlineLeft = deadlineMs ? Math.max(0, Math.ceil((deadlineMs - now) / 1000)) : null;

  useEffect(() => game.onError?.((m) => toast(tServer(m), 'error')), [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => game.onInfo?.((m) => toast(tServer(m), 'info')), [game]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, refresh] = useState(0);

  // Reactions: who is laughing / crying / angry / flexing right now.
  const [moods, setMoods] = useState<Record<string, { r: Reaction; until: number }>>({});
  useEffect(
    () =>
      game.onReact?.((playerId, r) => {
        if (getPrefs().reactionsOff) return;
        playReaction(r);
        const until = Date.now() + REACTION_MS;
        setMoods((m) => ({ ...m, [playerId]: { r, until } }));
        setTimeout(() => setMoods((m) => (m[playerId]?.until === until ? Object.fromEntries(Object.entries(m).filter(([k]) => k !== playerId)) : m)), REACTION_MS + 50);
      }),
    [game],
  );
  const moodOf = (id: string) => moods[id]?.r ?? null;

  // Chat (online only): bubbles over the seats, and a count of lines you haven't seen.
  const hasChat = !!game.say;
  const botNames = s.players.filter((p) => p.isBot).map((p) => p.name);
  const sideTab = hasChat ? prefs.sideTab : 'moves';
  const [chatSheet, setChatSheet] = useState(false);
  const [unread, setUnread] = useState(0);
  const [bubbles, setBubbles] = useState<Record<string, { text: string; until: number }>>({});
  const chatSeen = useRef(false);
  const isPhone = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches;
  chatSeen.current = chatSheet || (sideTab === 'chat' && !isPhone());
  useEffect(
    () =>
      game.onChat?.((line) => {
        if (line.seatId === HUMAN_ID) return;
        play('chat');
        if (!chatSeen.current) setUnread((n) => n + 1);
        const until = Date.now() + BUBBLE_MS;
        setBubbles((b) => ({ ...b, [line.seatId]: { text: line.text, until } }));
        setTimeout(() => setBubbles((b) => (b[line.seatId]?.until === until ? Object.fromEntries(Object.entries(b).filter(([k]) => k !== line.seatId)) : b)), BUBBLE_MS + 50);
      }),
    [game], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    if (chatSheet || (sideTab === 'chat' && !isPhone())) setUnread(0);
  }, [chatSheet, sideTab]);
  const chatBubble = (p: Player) => {
    const b = bubbles[p.id];
    return b ? <ChatBubble key={b.until} text={b.text} /> : null;
  };
  const reactionPop = (p: Player) => {
    const r = moodOf(p.id);
    return r ? <ReactionPop key={moods[p.id].until} code={avatarFor(p)} mood={r} bot={p.isBot} /> : null;
  };
  const rects = useRef<Record<string, Rect>>({});
  const suppressClick = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const toast = (text: string, tone: Tone) => {
    const id = ++toastSeq;
    setToasts((ts) => [...ts.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), tone === 'big' ? 4500 : 3800);
  };

  /** A sound for each move, timed to land with its animation. */
  const soundFor = (e: (typeof s.events)[number], powerHold: number) => {
    const anim = !reducedMotion();
    switch (e.kind) {
      case 'deal':
        return play('shuffle');
      case 'draw':
        return play('draw');
      case 'swap':
      case 'takeDiscard':
        play('flip', anim ? 450 : 0);
        return play('place', anim ? 1150 : 0);
      case 'discard':
        return play('place', anim ? 150 + powerHold + 400 : 0);
      case 'snap':
        return play('burn', anim ? 350 : 0);
      case 'snapWrong':
      case 'snapSlow':
        return play('wrong', anim ? 450 : 0);
      case 'penalty':
        return play('penalty', anim ? 1500 : 0);
      case 'reshuffle':
        return play('shuffle');
      case 'lastCall':
        return play('turn');
      case 'pedro':
        return isPedroCall(e) ? play('pedro') : play('place');
      case 'power':
        if (e.reveal) return play('peek');
        if (e.slots?.length === 2 && e.slots[0].playerId !== e.slots[1].playerId) return play('swap', anim ? 300 : 0);
        return play('shuffle');
    }
  };

  // New game events → reveals, flashes, toasts and flying cards.
  // Runs before the "remember positions" effect below, so `rects.current` still holds the old layout.
  useLayoutEffect(() => {
    const fresh = s.events.filter((e) => e.id > lastSeen.current);
    if (!fresh.length) return;
    lastSeen.current = s.seq;
    const t = Date.now();
    const rv: Record<string, number> = {};
    const fl: Record<string, number> = {};
    const newFlights: Flight[] = [];
    const curRects = measure();
    const pk: typeof peeks = {};
    const sh: Record<string, number> = {};
    const pen: Record<string, { until: number; n: number; why: string }> = {};
    const rej: Record<string, number> = {};
    let powerHold = 0;
    let gateEnd = 0;
    let gateActor = '';
    for (const e of fresh) {
      if (e.kind === 'power') {
        const twoPlayers = e.slots?.length === 2 && e.slots[0].playerId !== e.slots[1].playerId;
        powerHold = e.actorId === HUMAN_ID ? 300 : e.reveal ? 2600 : twoPlayers ? 1100 : 1400;
      }
      if (e.kind === 'penalty' && e.actorId && e.slots?.length) {
        const byMe = e.penalty?.byId === HUMAN_ID;
        const by = e.penalty?.byId ? getPlayer(s, e.penalty.byId)?.name ?? '' : '';
        const why = (
          e.penalty?.reason === 'wrong'
            ? tx('Wrong card')
            : e.penalty?.reason === 'slow'
              ? tx('Too slow')
              : e.penalty?.reason === 'caught'
                ? byMe
                  ? tx('You got them')
                  : e.actorId === HUMAN_ID
                    ? tx('{name} got you', { name: by })
                    : tx('{name} got them', { name: by })
                : ''
        ).toUpperCase();
        pen[e.actorId] = { until: t + 4500, n: e.slots.length, why };
      }
      if ((e.kind === 'snapWrong' || e.kind === 'snapSlow') && e.slots?.[0]) rej[keyOfRef(e.slots[0])] = t + 4500;
      const ref0 = e.slots?.[0];
      if (e.kind === 'power' && e.reveal && ref0 && e.actorId && e.actorId !== HUMAN_ID) {
        // Someone peeks (7/8): lift the card towards them so everyone sees WHICH card, but not its face.
        const k = keyOfRef(ref0);
        const cr = curRects[k];
        const sr = curRects[`seat:${e.actorId}`];
        let dx = 0;
        let dy = -1;
        if (cr && sr) {
          const vx = sr.x + sr.w / 2 - (cr.x + cr.w / 2);
          const vy = sr.y + sr.h / 2 - (cr.y + cr.h / 2);
          const len = Math.hypot(vx, vy);
          if (len > 60) {
            dx = vx / len;
            dy = vy / len;
          }
        }
        pk[k] = { until: t + 2800, ax: -dy, ay: dx, px: dx * 28, py: dy * 28 - 8, by: e.actorId };
      }
      if (e.kind === 'power' && !e.reveal && e.slots?.length && e.slots.every((r) => r.playerId === e.slots![0].playerId)) {
        sh[e.slots[0].playerId] = t + 1300;
      }
      if (e.reveal && (e.reveal.to === 'all' || e.reveal.to.includes(HUMAN_ID))) {
        const dur = e.kind === 'peek' ? Infinity : e.reveal.to === 'all' ? 4500 : 3000;
        for (const { card } of e.reveal.cards) rv[card.id] = t + dur;
      }
      for (const r of e.slots ?? []) fl[keyOfRef(r)] = t + 1800;
      const tone = TOAST_TONE[e.kind];
      if (tone && !(e.kind === 'power' && e.actorId === HUMAN_ID) && !isPedroCall(e)) toast(eventText(e, s, HUMAN_ID), tone);
      if (!reducedMotion() && fresh.length < 12) {
        const fs = flightsFor(e, s, rects.current, curRects, HUMAN_ID, e.kind === 'discard' ? powerHold : 0, faceOf);
        newFlights.push(...fs);
        if (e.actorId && e.actorId !== HUMAN_ID) {
          for (const f of fs) {
            if (t + f.delay + f.dur > gateEnd) {
              gateEnd = t + f.delay + f.dur;
              gateActor = e.actorId;
            }
          }
        }
      }
      if (e.kind === 'snap') {
        const from = t + (reducedMotion() ? 0 : 350);
        setBurnAt({ from, until: from + 1400 });
      }
      if (isPedroCall(e) && e.actorId) {
        const who = getPlayer(s, e.actorId);
        const mine = e.actorId === HUMAN_ID;
        setPedroSplash({
          until: t + 2800,
          title: 'PEDRO!',
          sub: mine
            ? isDefaultYou(me.name)
              ? tx('You called it!')
              : tx('{name}, you called it!', { name: me.name })
            : isAutoPedro(e)
              ? tx('{name} has no cards left — last round!', { name: who?.name ?? '' })
              : tx('{name} called it — last round!', { name: who?.name ?? '' }),
        });
      }
      if (fresh.length < 12) soundFor(e, powerHold);
      if (e.kind === 'discard') powerHold = 0;
    }
    // Only hold back the *start* of your turn — never block you in the middle of it.
    const turnPassedToMe = fresh.some((e) => (e.kind === 'turn' || e.kind === 'start') && e.actorId === HUMAN_ID);
    if (turnPassedToMe && fresh.length < 12) play('turn', Math.max(0, gateEnd - t));
    if (turnPassedToMe && gateEnd > t) setGate({ until: gateEnd + 150, actorId: gateActor });
    setReveals((r) => ({ ...r, ...rv }));
    setFlashes((f) => ({ ...f, ...fl }));
    if (Object.keys(pk).length) setPeeks((p) => ({ ...p, ...pk }));
    if (Object.keys(sh).length) setShuffles((x) => ({ ...x, ...sh }));
    if (Object.keys(pen).length) setPenalties((x) => ({ ...x, ...pen }));
    if (Object.keys(rej).length) setRejected((x) => ({ ...x, ...rej }));
    if (newFlights.length) {
      setFlights((f) => [...f, ...newFlights]);
      setHidden((h) => {
        const n = { ...h };
        for (const f of newFlights) n[f.hideKey] = (n[f.hideKey] ?? 0) + 1;
        return n;
      });
    }
  }, [s.seq]); // eslint-disable-line react-hooks/exhaustive-deps

  // The start-of-round peek stays face-up until you're ready. If the timer made you ready
  // (you didn't tap "I've got them"), give a short last look, then turn them face down.
  const imReady = s.phase !== 'peek' || !!s.ready[HUMAN_ID];
  useEffect(() => {
    if (!imReady) return;
    setReveals((r) => {
      if (!Object.values(r).includes(Infinity)) return r;
      const until = Date.now() + 2500;
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v === Infinity ? until : v]));
    });
  }, [imReady, s.seq]);

  // Remember where everything is, for the next animation.
  useLayoutEffect(() => {
    rects.current = measure();
  });

  const onFlightDone = (f: Flight) => {
    setFlights((fs) => fs.filter((x) => x.id !== f.id));
    setHidden((h) => ({ ...h, [f.hideKey]: Math.max(0, (h[f.hideKey] ?? 1) - 1) }));
  };

  useEffect(() => {
    if (!(myTurn && s.phase === 'turnStart')) setTakeMode(false);
    if (activePower !== 9) setNineFirst(null);
  }, [s.phase, s.current, myTurn, activePower]);

  const run = (...actions: Action[]) => {
    for (const a of actions) {
      const err = game.dispatch(a);
      if (err) {
        toast(tServer(err), 'error');
        return false;
      }
    }
    return true;
  };

  /** Use the power of the card in hand: it goes to the discard pile, then the power happens. */
  const usePower = (a: Omit<Extract<Action, { type: 'POWER' }>, 'type' | 'playerId'>) => {
    run({ type: 'POWER', playerId: HUMAN_ID, ...a });
  };

  /** Throw the held card away without using its power. */
  const discardHeld = () => {
    if (!myTurn) return;
    if (s.phase === 'drawn') {
      const p = s.drawn ? powerOf(s.drawn) : null;
      run({ type: 'DISCARD', playerId: HUMAN_ID }, ...(p ? [{ type: 'SKIP_POWER', playerId: HUMAN_ID } as Action] : []));
    } else if (s.phase === 'power') run({ type: 'SKIP_POWER', playerId: HUMAN_ID });
  };

  const isFaceUp = (c: Card | null) => {
    if (!c) return false;
    return (reveals[c.id] ?? 0) > now;
  };

  // ───────────── taps ─────────────

  const tapTarget = (ref: SlotRef): boolean => {
    const mine = ref.playerId === HUMAN_ID;
    if (s.phase === 'peek') return mine && !s.peeked[HUMAN_ID];
    if (!myTurn) return false;
    if (s.phase === 'turnStart') return takeMode && mine;
    if (choosing) return false;
    if (activePower === 7) return mine;
    if (activePower === 8) return !mine;
    if (activePower === 9) return !nineFirst || nineFirst.playerId !== ref.playerId || keyOfRef(nineFirst) === keyOfRef(ref);
    if (activePower === 10) return true; // any player's hand, yours included
    return s.phase === 'drawn' && mine;
  };

  const onSlotTap = (ref: SlotRef) => {
    if (suppressClick.current) return;
    const mine = ref.playerId === HUMAN_ID;
    if (s.phase === 'peek') {
      if (!mine || s.peeked[HUMAN_ID]) return;
      const sel = peekSel.includes(ref.slot) ? peekSel.filter((x) => x !== ref.slot) : [...peekSel, ref.slot];
      setPeekSel(sel);
      if (sel.length === 2) run({ type: 'PEEK', playerId: HUMAN_ID, slots: [sel[0], sel[1]] });
      return;
    }
    if (!myTurn || !tapTarget(ref)) return;
    if (s.phase === 'turnStart') {
      setTakeMode(false);
      run({ type: 'TAKE_DISCARD', playerId: HUMAN_ID, slot: ref.slot });
      return;
    }
    if (activePower === 7 && mine) return usePower({ target: ref });
    if (activePower === 8 && !mine) return usePower({ target: ref });
    if (activePower === 10) return usePower({ targetPlayerId: ref.playerId });
    if (activePower === 9) {
      if (!nineFirst || nineFirst.playerId === ref.playerId) {
        setNineFirst(nineFirst && keyOfRef(nineFirst) === keyOfRef(ref) ? null : ref);
      } else {
        usePower({ target: nineFirst, target2: ref });
        setNineFirst(null);
      }
      return;
    }
    if (s.phase === 'drawn' && mine && !activePower) run({ type: 'SWAP', playerId: HUMAN_ID, slot: ref.slot });
  };

  const onDeckTap = () => {
    if (suppressClick.current) return;
    if (myTurn && s.phase === 'turnStart') run({ type: 'DRAW', playerId: HUMAN_ID });
  };

  const onDiscardTap = () => {
    if (suppressClick.current) return;
    if (!myTurn) return;
    if (s.phase === 'turnStart') {
      if (s.discard.length && !s.topBurned) setTakeMode(!takeMode);
      else if (s.topBurned) toast(tx('That card is burned — it cannot be taken.'), 'error');
    } else discardHeld();
  };

  const onSeatTap = (p: Player) => {
    if (activePower === 10) usePower({ targetPlayerId: p.id });
  };

  // ───────────── drag & drop ─────────────

  const canDrag = (src: DragSrc) => {
    switch (src.kind) {
      case 'slot':
        return canThrow;
      case 'held':
        return myTurn && s.phase === 'drawn';
      case 'deck':
        return myTurn && s.phase === 'turnStart';
      case 'discard':
        return myTurn && s.phase === 'turnStart' && !s.topBurned;
    }
  };

  const dropTargetsFor = (src: DragSrc): ((key: string) => boolean) => {
    switch (src.kind) {
      case 'slot':
        return (k) => k === 'discard';
      case 'held':
        return (k) => k === 'discard' || k.startsWith(`slot:${HUMAN_ID}:`);
      case 'discard':
        return (k) => k.startsWith(`slot:${HUMAN_ID}:`);
      case 'deck':
        return (k) => k === 'zone:me' || k.startsWith(`slot:${HUMAN_ID}:`);
    }
  };

  const findDrop = (x: number, y: number, accept: (k: string) => boolean): string | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const k = (el as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key;
      if (k && accept(k)) return k;
    }
    // Be generous with the discard pile — it's the main target when you're in a hurry.
    if (accept('discard')) {
      const r = document.querySelector('[data-key="discard"]')?.getBoundingClientRect();
      const pad = 36;
      if (r && x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad) return 'discard';
    }
    return null;
  };

  const onDrop = (src: DragSrc, key: string) => {
    const slot = key.startsWith(`slot:${HUMAN_ID}:`) ? Number(key.split(':')[2]) : -1;
    if (src.kind === 'slot' && key === 'discard') run({ type: 'SNAP', playerId: HUMAN_ID, target: src.ref, cardId: src.card.id });
    else if (src.kind === 'held' && key === 'discard') discardHeld();
    else if (src.kind === 'held' && slot >= 0) run({ type: 'SWAP', playerId: HUMAN_ID, slot });
    else if (src.kind === 'discard' && slot >= 0) run({ type: 'TAKE_DISCARD', playerId: HUMAN_ID, slot });
    else if (src.kind === 'deck') run({ type: 'DRAW', playerId: HUMAN_ID });
  };

  const startDrag = (e: ReactPointerEvent<HTMLElement>, src: DragSrc) => {
    if (e.button !== 0 || !canDrag(src)) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const w = e.currentTarget.getBoundingClientRect().width;
    const accept = dropTargetsFor(src);
    let dragging = false;
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) dragging = true;
      if (dragging) {
        ev.preventDefault();
        setDrag({ src, x: ev.clientX, y: ev.clientY, w, over: findDrop(ev.clientX, ev.clientY, accept) });
      }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!dragging) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 60);
      setDrag(null);
      const key = ev.type === 'pointerup' ? findDrop(ev.clientX, ev.clientY, accept) : null;
      if (key) onDrop(src, key);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const dragAccept = drag ? dropTargetsFor(drag.src) : null;
  const dropProps = (key: string) => ({
    dropTarget: !!dragAccept?.(key),
    over: drag?.over === key,
  });

  // ───────────── rendering ─────────────

  const renderHand = (p: Player) => (
    <div className={`hand ${(shuffles[p.id] ?? 0) > now ? 'is-shuffling' : ''}`}>
      {p.hand.map((c, slot) => {
        const ref = { playerId: p.id, slot };
        const key = keyOfRef(ref);
        if (!c) return <CardView key={slot} card={null} faceUp={false} empty dataKey={key} style={gridPos(slot)} />;
        const selected =
          (p.id === HUMAN_ID && s.phase === 'peek' && peekSel.includes(slot) && !s.peeked[HUMAN_ID]) ||
          (!!nineFirst && keyOfRef(nineFirst) === key);
        const faceUp = isFaceUp(c);
        const peek = peeks[key] && peeks[key].until > now ? peeks[key] : null;
        const style = {
          ...gridPos(slot),
          '--sx': `${((slot * 53) % 7) * 9 - 27}px`,
          '--sy': `${((slot * 31) % 5) * 10 - 20}px`,
          '--sr': `${((slot * 17) % 9) * 5 - 20}deg`,
          ...(peek ? { '--px': `${peek.px}px`, '--py': `${peek.py}px`, '--ax': peek.ax, '--ay': peek.ay } : {}),
        } as CSSProperties;
        return (
          <CardView
            key={slot}
            card={faceOf(c)}
            faceUp={faceUp}
            dataKey={key}
            style={style}
            className={peek ? 'is-peeked' : (rejected[key] ?? 0) > now ? 'is-rejected' : ''}
            selectable={tapTarget(ref)}
            selected={selected}
            hidden={(hidden[key] ?? 0) > 0}
            flash={(flashes[key] ?? 0) > now}
            dim={drag?.src.kind === 'slot' && keyOfRef(drag.src.ref) === key}
            draggable={canThrow}
            {...dropProps(key)}
            onClick={() => onSlotTap(ref)}
            onPointerDown={(e) => startDrag(e, { kind: 'slot', ref, card: c, faceUp })}
          />
        );
      })}
    </div>
  );

  /** Next to a rival's name: a person for friends, a tick once asked, a + to add (or accept) them. */
  const friendMark = (p: Player) => {
    const f = game.friendship?.(p.id, lobbyMe);
    if (!f) return null;
    if (f === 'friend')
      return (
        <span className="friend-mark" title={tx('{name} is your friend', { name: p.name })}>
          <Icon name="person" size={14} title={tx('{name} is your friend', { name: p.name })} />
        </span>
      );
    if (f === 'sent')
      return (
        <span className="friend-mark friend-mark--sent" title={tx('Request sent')}>
          <Icon name="check" size={11} title={tx('Request sent')} />
        </span>
      );
    const label = f === 'asked' ? tx('Accept {name}', { name: p.name }) : tx('Send {name} a friend request', { name: p.name });
    return (
      <button
        className={`befriend ${f === 'asked' ? 'befriend--asked' : ''}`}
        title={label}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          game.befriend?.(p.id);
          refresh((n) => n + 1);
        }}
      >
        <Icon name="plus" size={12} />
      </button>
    );
  };

  const badges = (p: Player) => (
    <>
      {s.pedro?.callerId === p.id && <span className="badge badge--pedro">Pedro!</span>}
      {/* Opponents' seats light up on their turn; the label only goes on yours (space is tight). */}
      {isPlayPhase(s) && shownCurId === p.id && p.id === HUMAN_ID && <span className="badge badge--turn">{tx('playing')}</span>}
      {s.phase === 'peek' && s.ready[p.id] && <span className="badge">{tx('ready')}</span>}
      {game.isAway?.(p.id) && <span className="badge badge--away"><Icon name="away" size={12} /> {tx('away')}</span>}
      {Object.values(peeks).some((v) => v.by === p.id && v.until > now) && <span className="badge badge--peek"><Icon name="eye" size={13} /> {tx('peeking')}</span>}
      {(shuffles[p.id] ?? 0) > now && <span className="badge badge--peek"><Icon name="shuffle" size={13} /> {tx('shuffled')}</span>}
      {(penalties[p.id]?.until ?? 0) > now && (
        <span className="badge badge--penalty">
          +{penalties[p.id].n} · {penalties[p.id].why.toLowerCase() || (penalties[p.id].n > 1 ? tx('cards') : tx('card'))}
        </span>
      )}
    </>
  );

  const penaltyPop = (id: string) => {
    const pen = penalties[id];
    if (!pen || pen.until <= now) return null;
    return (
      <div key={pen.until} className="penalty-pop" aria-hidden>
        <span className="penalty-pop-n">+{pen.n}</span>
        {pen.why && <span className="penalty-pop-why">{pen.why}</span>}
      </div>
    );
  };

  // Clockwise from you, in turn order: whoever plays after you sits on your left, the one before you on your right.
  // Everyone sees the same circle, just from their own chair.
  const myIndex = Math.max(0, s.players.findIndex((p) => p.id === HUMAN_ID));
  const opponents = [...s.players.slice(myIndex + 1), ...s.players.slice(0, myIndex)];
  /** Seats keep a fixed size: with many (penalty) cards, the cards shrink instead of the seat growing. */
  const handScale = (p: Player): CSSProperties => {
    const cols = 2 + Math.max(0, Math.ceil((p.hand.length - 4) / 2));
    return { '--cols': cols, ...(cols > 3 ? { '--cw': `calc(var(--base-cw) * ${3 / cols})` } : {}) } as CSSProperties;
  };
  const limitText = s.settings.limit ? ` / ${s.settings.limit}` : '';
  const discardHidden = hidden.discard ?? 0;
  const visibleDiscard = s.discard.slice(0, Math.max(0, s.discard.length - discardHidden));
  const shownTop = visibleDiscard[visibleDiscard.length - 1] ?? null;
  const shownUnder = visibleDiscard[visibleDiscard.length - 2] ?? null;
  const top = topDiscard(s);
  const deckActive = myTurn && s.phase === 'turnStart';
  const discardActive = myTurn && (s.phase === 'drawn' || s.phase === 'power' || (s.phase === 'turnStart' && !!top && !s.topBurned));

  return (
    <div className={`table ${prefs.animations ? '' : 'no-anim'}`}>
      <header className="topbar">
        <IconButton icon="home" label={tx('Back to the menu')} onClick={requestExit} />
        <div className="title">
          PEDRO <span className="round">{tx('Round {n}', { n: s.round })}</span>
        </div>
        <div className="topbar-right">
          <IconButton
            icon={prefs.sound ? 'sound' : 'mute'}
            label={prefs.sound ? tx('Sound on — tap to mute') : tx('Sound off — tap to turn on')}
            off={!prefs.sound}
            pressed={prefs.sound}
            onClick={() => setPrefs({ sound: !prefs.sound })}
           
          />
          <IconButton
            icon="music"
            label={prefs.musicStyle === 'off' ? tx('Music off — tap to turn on (change the style in Settings)') : tx('Music on — tap to turn off')}
            off={prefs.musicStyle === 'off'}
            pressed={prefs.musicStyle !== 'off'}
            onClick={toggleMusic}
           
          />
          <IconButton icon="gear" label={tx('Settings: table, deck, sound, language')} onClick={() => setShowSettings(true)} />
          <IconButton icon="help" label={tx('Rules')} onClick={() => setShowRules(true)} />
        </div>
      </header>

      <main className={`felt felt--n${opponents.length}`}>
          {opponents.map((p, i) => (
            <div
              key={p.id}
              data-key={`seat:${p.id}`}
              style={handScale(p)}
              className={`seat seat--opp area-o${i} ${(penalties[p.id]?.until ?? 0) > now ? 'is-penalized' : ''} ${isPlayPhase(s) && shownCurId === p.id ? 'is-active' : ''} ${activePower === 10 ? 'is-target' : ''}`}
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('.card')) onSeatTap(p);
              }}
            >
              <div className="seat-head">
                <Avatar code={avatarFor(p)} size={28} className="seat-avatar" bot={p.isBot} mood={moodOf(p.id)} />
                <span className="seat-name">{p.name}</span>
                {friendMark(p)}
                <span className="seat-score">
                  {p.total}
                  {limitText}
                </span>
                {badges(p)}
              </div>
              {penaltyPop(p.id)}
              {reactionPop(p)}
              {chatBubble(p)}
              {renderHand(p)}
              {s.drawn && cur.id === p.id && s.phase === 'drawn' && (
                <div className="held held--opp">
                  <CardView card={null} faceUp={false} dataKey={heldKey(p.id)} hidden={(hidden[heldKey(p.id)] ?? 0) > 0} />
                </div>
              )}
            </div>
          ))}

        <section className="center">
          <div className="pile">
            <CardView
              card={null}
              faceUp={false}
              dataKey="deck"
              selectable={deckActive}
              draggable={deckActive}
              title={tx('Deck — tap or drag to draw')}
              onClick={onDeckTap}
              onPointerDown={(e) => startDrag(e, { kind: 'deck' })}
            />
            <span className="pile-label">{tx('Deck · {n}', { n: s.deck.length })}</span>
          </div>

          <div className={`pile pile--discard ${lastCall && s.snap.open ? 'is-lastcall' : ''}`}>
            <div className="discard-stack">
              {shownUnder && (
                <div className="under">
                  <CardView card={shownUnder} faceUp />
                </div>
              )}
              <CardView
                card={shownTop}
                faceUp
                empty={!shownTop}
                dataKey="discard"
                selectable={discardActive}
                selected={takeMode}
                draggable={myTurn && s.phase === 'turnStart' && !s.topBurned && !!top}
                {...dropProps('discard')}
                title={s.topBurned ? tx('Burned — cannot be taken') : tx('Discard pile')}
                onClick={onDiscardTap}
                onPointerDown={(e) => top && startDrag(e, { kind: 'discard', card: top })}
              />
              {s.topBurned && !discardHidden && <Icon name="fire" className="burned" size={30} />}
              {burnAt && now >= burnAt.from - 250 && now < burnAt.until && (
                <span key={burnAt.from} className="burn-fx" aria-hidden>
                  <Icon name="fire" />
                  <Icon name="fire" />
                  <Icon name="fire" />
                </span>
              )}
            </div>
            <span className="pile-label">{s.topBurned && !discardHidden ? tx('Burned') : tx('Discard')}</span>
          </div>
        </section>

        <section
          className={`seat seat--me ${(penalties[HUMAN_ID]?.until ?? 0) > now ? 'is-penalized' : ''} ${myTurn ? 'is-active' : ''} ${drag && dragAccept?.('zone:me') ? 'is-droptarget' : ''}`}
          data-key="zone:me"
        >
          <div className="seat-head">
            <Avatar code={avatarFor(me)} size={30} className="seat-avatar" mood={moodOf(HUMAN_ID)} />
            <span className="seat-name">{me.name}</span>
            <span className="seat-score">
              {me.total}
              {limitText}
            </span>
            {badges(me)}
            {myTurn && s.phase === 'turnStart' && !s.pedro && (
              <button className="btn btn--pedro" onClick={() => run({ type: 'CALL_PEDRO', playerId: HUMAN_ID })}>
                PEDRO!
              </button>
            )}
          </div>
          {penaltyPop(HUMAN_ID)}
          {reactionPop(me)}
          <div className="seat-body">
            <Hint
              meId={HUMAN_ID}
              deadline={deadlineLeft}
              s={s}
              myTurn={myTurn}
              shownCurName={getPlayer(s, shownCurId)?.name ?? ''}
              takeMode={takeMode}
              nineFirst={nineFirst}
              activePower={activePower}
              choosing={choosing}
              heldMode={heldIsPower ? heldMode : null}
              onHeldMode={setHeldMode}
              onReady={() => {
                setReveals((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== Infinity)));
                setPeekSel([]);
                run({ type: 'READY', playerId: HUMAN_ID });
              }}
            />
            {renderHand(me)}
            {held && (
              <div className="held held--me">
                <CardView
                  card={held}
                  faceUp
                  dataKey={heldKey(HUMAN_ID)}
                  hidden={(hidden[heldKey(HUMAN_ID)] ?? 0) > 0}
                  draggable
                  dim={drag?.src.kind === 'held'}
                  onPointerDown={(e) => startDrag(e, { kind: 'held', card: held })}
                />
                <span className="held-label">{powerOf(held) ? `Power ${held.rank}` : 'In your hand'}</span>
              </div>
            )}
          </div>
        </section>
      </main>

      <aside className="sidebar">
        <h3>{tx('Scores')}</h3>
        <ul className="scores">
          {[...s.players]
            .sort((a, b) => a.total - b.total)
            .map((p) => (
              <li key={p.id} className={p.id === HUMAN_ID ? 'is-me' : ''}>
                <span className="score-name">
                  {p.name}
                  {p.isBot && (
                    <span className="score-bot" title={tx('Computer player')} aria-label={tx('Computer player')}>
                      <Icon name="robot" size={14} />
                    </span>
                  )}
                </span>
                <span>
                  {handCount(p) === 1 ? tx('1 card') : tx('{n} cards', { n: handCount(p) })} · <b>{p.total}</b>
                </span>
              </li>
            ))}
        </ul>
        {hasChat && (
          <div className="side-tabs" role="tablist">
            <button role="tab" aria-selected={sideTab === 'moves'} className={sideTab === 'moves' ? 'is-on' : ''} onClick={() => setPrefs({ sideTab: 'moves' })}>
              {tx('Moves')}
            </button>
            <button role="tab" aria-selected={sideTab === 'chat'} className={sideTab === 'chat' ? 'is-on' : ''} onClick={() => setPrefs({ sideTab: 'chat' })}>
              {tx('Chat')}
              {unread > 0 && sideTab !== 'chat' && <span className="unread">{unread > 9 ? '9+' : unread}</span>}
            </button>
          </div>
        )}
        {sideTab === 'chat' ? (
          <ChatPanel game={game} meId={HUMAN_ID} bots={botNames} onlyBots={botNames.length === s.players.length - 1} />
        ) : game.showLog ? (
          !hasChat && <h3>{tx('What happened')}</h3>
        ) : (
          <p className="muted small">{tx('Move history is hidden — trust your memory!')}</p>
        )}
        <ol className="log" hidden={!game.showLog || sideTab === 'chat'}>
          {s.events
            .filter((e) => e.kind !== 'turn' && e.kind !== 'ready')
            .slice(-40)
            .reverse()
            .map((e) => (
              <li key={e.id} className={`log--${e.kind}`}>
                {eventText(e, s, HUMAN_ID)}
              </li>
            ))}
        </ol>
      </aside>

      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>

      {pedroSplash && pedroSplash.until > now && (
        <div key={pedroSplash.until} className="pedro-splash" aria-live="assertive">
          <div className="pedro-splash-title">{pedroSplash.title}</div>
          <div className="pedro-splash-sub">{pedroSplash.sub}</div>
        </div>
      )}

      {flights.map((f) => (
        <FlightView key={f.id} f={f} onDone={onFlightDone} />
      ))}

      {drag && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y, '--cw': `${drag.w}px` } as CSSProperties}>
          <CardView
            card={drag.src.kind === 'deck' ? null : faceOf(drag.src.card)}
            faceUp={drag.src.kind === 'held' || drag.src.kind === 'discard' || (drag.src.kind === 'slot' && drag.src.faceUp)}
          />
        </div>
      )}

      {(s.phase === 'roundEnd' || s.phase === 'gameOver') && flights.length === 0 && (
        <RoundReveal
          key={`${s.round}-${s.phase}`}
          meId={HUMAN_ID}
          restartLabel={restartLabel}
          s={s}
          onNext={() => run({ type: 'READY_NEXT', playerId: HUMAN_ID })}
          deadline={deadlineLeft}
          onRestart={onRestart}
          onExit={requestExit}
          moodOf={moodOf}
        />
      )}

      {game.react && <ReactionBar onReact={(r) => game.react!(r)} />}

      {/* Phones: the side panel is far below the table, so the chat opens from a button. */}
      {hasChat && (
        <button className={`chat-fab ${chatSheet ? 'is-open' : ''}`} aria-label={chatSheet ? tx('Close chat') : tx('Chat')} onClick={() => setChatSheet(!chatSheet)}>
          {chatSheet ? '×' : <Icon name="chat" size={20} />}
          {unread > 0 && !chatSheet && <span className="unread">{unread > 9 ? '9+' : unread}</span>}
        </button>
      )}
      {hasChat && chatSheet && (
        <div className="chat-sheet" role="dialog" aria-label={tx('Chat')}>
          <ChatPanel game={game} meId={HUMAN_ID} bots={botNames} onlyBots={botNames.length === s.players.length - 1} autoFocus />
        </div>
      )}

      {showRules && <Rules onClose={() => setShowRules(false)} />}
      {confirmLeave && (
        <div className="modal-backdrop" onClick={() => setConfirmLeave(false)}>
          <div className="modal leave-confirm" role="alertdialog" aria-labelledby="leave-title" onClick={(e) => e.stopPropagation()}>
            <span className="leave-icon" aria-hidden>
              <Icon name="leave" size={28} />
            </span>
            <h2 id="leave-title">{tx('Leave the game?')}</h2>
            <p className="muted">{leaveNote}</p>
            <div className="leave-actions">
              <button className="btn btn--primary btn--big" onClick={() => setConfirmLeave(false)} autoFocus>
                {tx('Keep playing')}
              </button>
              <button
                className="btn btn--ghost"
                onClick={() => {
                  setConfirmLeave(false);
                  onExit();
                }}
              >
                {tx('Leave')}
              </button>
            </div>
          </div>
        </div>
      )}
      {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
    </div>
  );
}

const POWER_SHORT: Record<PowerRank, string> = {
  7: en('peek yours'),
  8: en('peek a rival'),
  9: en('blind swap'),
  10: en('shuffle a hand'),
};

const POWER_USE: Record<PowerRank, string> = {
  7: en('Use the power: peek at one of your cards'),
  8: en("Use the power: peek at an opponent's card"),
  9: en('Use the power: swap two cards blindly'),
  10: en("Use the power: shuffle a player's cards"),
};

function Hint(props: {
  meId: string;
  deadline: number | null;
  s: GameState;
  myTurn: boolean;
  shownCurName: string;
  takeMode: boolean;
  nineFirst: SlotRef | null;
  activePower: PowerRank | null;
  /** Holding a power card and haven't chosen yet: power or keep? */
  choosing: boolean;
  heldMode: 'ask' | 'power' | 'swap' | null;
  onHeldMode: (m: 'ask' | 'power' | 'swap') => void;
  onReady: () => void;
}) {
  const { s, myTurn, takeMode, nineFirst, activePower, onReady, choosing, heldMode, onHeldMode } = props;
  const prefs = usePrefs();
  const HUMAN_ID = props.meId;
  const top = topDiscard(s);
  let text = '';
  let button: JSX.Element | null = null;
  let choiceBar = false;

  if (s.phase === 'peek') {
    if (!s.peeked[HUMAN_ID]) text = tx('Tap 2 of your cards to look at them — only once, so memorize them!');
    else if (!s.ready[HUMAN_ID]) {
      text = tx('Memorize these two cards. They will be turned face down.');
      button = (
        <button className="btn btn--primary" onClick={onReady}>
          {tx("I've got them")}
        </button>
      );
    } else text = tx('Waiting for the others…');
  } else if (s.phase === 'lastCall') {
    text =
      top && s.snap.open
        ? tx('Last chance! Throw a {card} now — drag it onto the pile before the cards are counted.', { card: top.rank === 0 ? tx('Joker') : rankLabel(top.rank) })
        : tx('Counting the cards…');
  } else if (!isPlayPhase(s)) {
    text = '';
  } else if (!myTurn) {
    text = tx('{name} is playing… Drag a matching card onto the pile to throw it!', { name: props.shownCurName });
  } else if (s.phase === 'turnStart') {
    text = takeMode
      ? tx('Tap one of your cards to swap it with the {card} (tap the pile again to cancel).', { card: top ? cardLabel(top) : '' })
      : top && !s.topBurned
        ? tx('Your turn — tap the deck to draw, or drag the {card} onto one of your cards.', { card: cardLabel(top) })
        : tx('Your turn — tap the deck to draw.');
  } else if (choosing && s.drawn) {
    const r = s.drawn.rank as PowerRank;
    const detail = prefs.hintDetail;
    const pick = (m: 'power' | 'swap') => {
      // After a few choices you know the drill: switch to the short version (the ? brings the long one back).
      const n = prefs.powerChoices + 1;
      setPrefs({ powerChoices: n, ...(n === 3 ? { hintDetail: false } : {}) });
      onHeldMode(m);
    };
    // Phones: two small buttons beside your hand (your cards stay visible), one line of text underneath.
    const phone = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches;
    choiceBar = phone;
    text = detail
      ? phone
        ? `${tx('You drew a {n} — a power card! What do you want to do?', { n: r })} ${tx('…or tap the pile to throw it away.')}`
        : tx('You drew a {n} — a power card! What do you want to do?', { n: r })
      : tx('Power card {n}', { n: r });
    button = (
      <div className={`choice ${detail && !phone ? '' : 'choice--compact'}`}>
        <button
          className="hint-toggle"
          onClick={() => setPrefs({ hintDetail: !detail })}
          aria-label={detail ? tx('Shorter') : tx('Explain')}
          title={detail ? tx('Show the short version') : tx('Explain the choices')}
        >
          {detail ? '−' : '?'}
        </button>
        {detail && !phone ? (
          <>
            <button className="btn btn--primary" onClick={() => pick('power')}>
              {tx(POWER_USE[r])}
            </button>
            <button className="btn" onClick={() => pick('swap')}>
              {tx('Keep the {n} (swap it with one of my cards)', { n: r })}
            </button>
            <span className="muted small">{tx('…or tap the pile to throw it away.')}</span>
          </>
        ) : (
          <div className="choice-row">
            <button className="btn btn--primary" onClick={() => pick('power')}>
              <span className="choice-power">
                <Icon name="sparkle" size={16} /> {tx('Power')}
              </span>
              <small>{tx(POWER_SHORT[r])}</small>
            </button>
            <button className="btn" onClick={() => pick('swap')}>
              {tx('Keep')}
              <small>{tx('swap into hand')}</small>
            </button>
          </div>
        )}
      </div>
    );
  } else {

    const back =
      heldMode && heldMode !== 'ask' ? (
        <button className="btn btn--small" onClick={() => onHeldMode('ask')}>
          {tx('← Change my mind')}
        </button>
      ) : null;
    switch (activePower) {
      case 7:
        text = tx('Power 7: tap one of your cards to peek at it.');
        break;
      case 8:
        text = tx("Power 8: tap an opponent's card to peek at it.");
        break;
      case 9:
        text = nineFirst ? tx('Power 9: now tap a card of a different player — they swap blindly.') : tx('Power 9: tap two cards of different players to swap them blindly.');
        break;
      case 10:
        text = tx("Power 10: tap a player's cards (yours too) to shuffle them.");
        break;
      default:
        text = s.drawn
          ? heldMode === 'swap'
            ? tx('Keep the {card}: tap the card of yours it replaces, or tap the pile to throw it away.', { card: cardLabel(s.drawn) })
            : tx('You drew {card}. Tap or drag onto one of your cards to swap, or tap the pile to throw it away.', { card: cardLabel(s.drawn) })
          : '';
    }
    button = back;
  }

  return (
    <div className={`actionbar ${choiceBar ? 'actionbar--choice' : ''} ${myTurn || s.phase === 'lastCall' || (s.phase === 'peek' && !s.ready[HUMAN_ID]) ? 'is-urgent' : ''}`}>
      <p className="hint">
        {props.deadline !== null && props.deadline <= 20 && <span className="timer">⏱ {props.deadline}s</span>} {text}
      </p>
      {button}
    </div>
  );
}
