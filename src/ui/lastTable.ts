import type { Visibility } from '../online/protocol';

/**
 * The online game you walked out of while it was still going. Your seat stays yours on the server
 * (same token → same seat; the computer plays for you meanwhile), so the home page offers a way back.
 */
export type LastTable = { code: string; mode: Visibility; at: number };

const KEY = 'pedro.lastTable';
/** Rooms close after 30 minutes without activity; after that there's nothing to go back to. */
const MAX_AGE_MS = 30 * 60 * 1000;

export function rememberTable(code: string, mode: Visibility) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, mode, at: Date.now() } satisfies LastTable));
  } catch {
    /* private mode: no way back, that's fine */
  }
}

export function forgetTable() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function lastTable(): LastTable | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as LastTable | null;
    if (!v || typeof v.code !== 'string' || Date.now() - v.at > MAX_AGE_MS) return null;
    return v;
  } catch {
    return null;
  }
}
