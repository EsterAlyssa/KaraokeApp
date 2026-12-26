// Unione di due elenchi di canzoni: usata sia dal telefono sia dal server (api/sync.ts).
// Regola: canzone per canzone, vince la versione modificata più di recente (updatedAt).
// Una canzone eliminata (removed) resta eliminata, anche se l'altro telefono l'ha modificata dopo.
// Le canzoni presenti solo da una parte vengono tenute (così le nuove arrivano a tutti).
import type { Song } from './types';

export function mergeSongs(a: Song[], b: Song[]): Song[] {
  const byId = new Map<string, Song>();
  for (const s of a) byId.set(s.id, s);
  for (const s of b) {
    const cur = byId.get(s.id);
    if (!cur) {
      byId.set(s.id, s);
      continue;
    }
    const win = (s.updatedAt ?? 0) > (cur.updatedAt ?? 0) ? s : cur;
    const removed = cur.removed ?? s.removed;
    byId.set(s.id, removed && !win.removed ? { ...win, removed } : win);
  }
  return [...byId.values()].sort((x, y) => x.title.localeCompare(y.title, 'it'));
}

/** Versione di una canzone: cambia quando la si modifica o la si elimina. */
export const songVersion = (s: Song) => `${s.updatedAt ?? 0}${s.removed ? 'x' : ''}`;

/** true se i due elenchi contengono esattamente le stesse versioni delle canzoni. */
export function sameSongs(a: Song[], b: Song[]): boolean {
  if (a.length !== b.length) return false;
  const m = new Map(a.map((s) => [s.id, songVersion(s)]));
  return b.every((s) => m.get(s.id) === songVersion(s));
}
