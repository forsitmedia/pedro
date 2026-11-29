import { useSyncExternalStore } from 'react';
import { en } from '../i18n/mark';
import { browserLang, type Lang } from '../i18n/langs';

export type MusicStyle = 'off' | 'chill' | 'lounge' | 'upbeat';

export const MUSIC_STYLES: { id: MusicStyle; label: string }[] = [
  { id: 'chill', label: en('Relaxing') },
  { id: 'lounge', label: en('Lounge') },
  { id: 'upbeat', label: en('Upbeat') },
  { id: 'off', label: en('Off') },
];

export type TableTheme = 'felt' | 'wood' | 'space' | 'midnight';
export const TABLES: { id: TableTheme; label: string }[] = [
  { id: 'felt', label: en('Casino felt') },
  { id: 'wood', label: en('Wood') },
  { id: 'space', label: en('Moon base') },
  { id: 'midnight', label: en('Midnight') },
];

export type DeckStyle = 'classic' | 'clean' | 'deadly' | 'vintage';
export const DECKS: { id: DeckStyle; label: string }[] = [
  { id: 'classic', label: en('Classic') },
  { id: 'clean', label: en('Clean') },
  { id: 'deadly', label: en('Deadly') },
  { id: 'vintage', label: en('Vintage') },
];

/** Player preferences kept in this browser. */
export interface Prefs {
  sound: boolean;
  /** Always on (kept for older saved settings). */
  animations: boolean;
  musicStyle: MusicStyle;
  /** The style the music button turns back on. */
  musicPick: Exclude<MusicStyle, 'off'>;
  /** Show the long explanation in the power-card choice. */
  hintDetail: boolean;
  /** How many power-card choices you've made (after a few, the short version is enough). */
  powerChoices: number;
  table: TableTheme;
  deck: DeckStyle;
  /** Online games: the side panel shows the moves or the chat. */
  sideTab: 'moves' | 'chat';
  /** Reactions turned off: you can't send them and you don't see or hear anyone else's. */
  reactionsOff: boolean;
  lang: Lang;
}

const KEY = 'pedro.prefs';
const listeners = new Set<() => void>();

function load(): Prefs {
  const def: Prefs = { sound: true, animations: true, musicStyle: 'lounge', musicPick: 'lounge', table: 'felt', deck: 'classic', hintDetail: true, powerChoices: 0, sideTab: 'chat', reactionsOff: false, lang: browserLang() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // Older versions stored music as on/off.
    if (saved.music === false && !saved.musicStyle) saved.musicStyle = 'off';
    delete saved.music;
    const merged: Prefs = { ...def, ...saved, animations: true };
    if (merged.musicStyle !== 'off') merged.musicPick = merged.musicStyle;
    return merged;
  } catch {
    return def;
  }
}

let prefs = load();

export const getPrefs = () => prefs;

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch, animations: true };
  if (prefs.musicStyle !== 'off') prefs.musicPick = prefs.musicStyle;
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* private mode: keep it for this visit only */
  }
  for (const fn of listeners) fn();
}

export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const usePrefs = () => useSyncExternalStore(subscribe, getPrefs);
