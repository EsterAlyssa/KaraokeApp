// Salvataggio offline sul telefono (localStorage).
// Tenuto separato dal resto così in futuro si può aggiungere la sync tra i due telefoni.
import seed from '../data/seed.json';
import { FAMILY_GROUP_ID } from './group';
import { emptyNight, expireLive, isNight, nightDay, type NightState } from './night';
import { normalizeSong, withPeople } from './people';
import type { Song } from './types';

export type { NightState };

// Canzoni e serata sono salvate per gruppo di famiglia (vedi group.ts).
// Le chiavi senza gruppo sono quelle di prima dei gruppi: valgono per il gruppo "famiglia".
const OLD_SONGS_KEY = 'karaoke.songs.v1';
const OLD_NIGHT_KEY = 'karaoke.serata.v1';
const songsKey = (group: string) => `karaoke.songs.${group}.v1`;
const nightKey = (group: string) => `karaoke.serata.${group}.v1`;
const THEME_KEY = 'karaoke.theme.v1';
const ORIGINAL_KEY = 'karaoke.original.v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* spazio pieno o storage bloccato: l'app continua a funzionare in memoria */
  }
}

/**
 * Versione delle canzoni di partenza (src/data/seed.json). Va aumentata ogni volta che si
 * aggiungono canzoni o cantanti al seed: i telefoni già in uso le ricevono all'apertura.
 *   1 = import iniziale da Notion (133 canzoni)
 *   2 = + lista Vale e liste vecchie di Ester (180 canzoni, cantante "Con Vale")
 *   3 = + papà (da solo, con la mamma, con Ester), lista "mamma", resto dei duetti con la mamma
 */
export const SEED_VERSION = 3;
const SEED_VER_KEY = 'karaoke.seedver.v1';

/**
 * Porta le novità del seed in un elenco già in uso, senza perdere quello che si è fatto sul telefono:
 * - canzoni nuove: aggiunte;
 * - canzoni mai toccate sul telefono (niente `updatedAt`): prendono la versione del seed
 *   (così arrivano anche tonalità e cantanti corretti);
 * - canzoni eliminate: restano eliminate;
 * - canzoni già cantate/modificate: si aggiungono solo cantanti e mood nuovi
 *   (titolo, tonalità, date e gradimento restano quelli del telefono).
 */
export function applySeed(stored: Song[], seedSongs: Song[], now = Date.now()): Song[] {
  const byId = new Map(stored.map((s) => [s.id, normalizeSong(s)]));
  const same = (a: Song, b: Song) =>
    a.title === b.title &&
    a.artist === b.artist &&
    a.key === b.key &&
    a.people.join() === b.people.join() &&
    a.solo.join() === b.solo.join() &&
    a.moods.join() === b.moods.join();
  for (const raw of seedSongs) {
    const s = normalizeSong(raw);
    const cur = byId.get(s.id);
    if (!cur) {
      byId.set(s.id, s);
      continue;
    }
    if (cur.removed) continue; // eliminata: il seed non la riporta
    if (!cur.updatedAt) {
      if (!same(cur, s)) byId.set(s.id, { ...s, lastSung: cur.lastSung, score: cur.score, updatedAt: now });
      continue;
    }
    const people = [...new Set([...cur.people, ...s.people])];
    const solo = [...new Set([...cur.solo, ...s.solo])];
    const moods = [...new Set([...cur.moods, ...s.moods])];
    if (people.length !== cur.people.length || solo.length !== cur.solo.length || moods.length !== cur.moods.length) {
      byId.set(s.id, withPeople({ ...cur, moods, updatedAt: now }, people, solo));
    }
  }
  return [...byId.values()];
}

/** Canzoni di partenza, nel formato nuovo (il seed è nel formato vecchio, vedi people.ts). */
const seedSongs = () => (seed as unknown as Song[]).map(normalizeSong);

/** Ci sono canzoni salvate da prima dei gruppi? (telefoni già in uso: sono della famiglia) */
export const hasOldSongs = () => read<Song[]>(OLD_SONGS_KEY) != null;

/**
 * Canzoni del gruppo salvate sul telefono. Senza gruppo (nessuna chiave): nessuna canzone.
 * Il seed (canzoni da Notion) è della famiglia di Ester: vale solo per il gruppo "famiglia".
 * Gli altri gruppi partono vuoti e prendono le canzoni dal server.
 */
export function loadSongs(group: string | null): Song[] {
  if (!group) return [];
  if (group !== FAMILY_GROUP_ID) return (read<Song[]>(songsKey(group)) ?? []).map(normalizeSong);
  const stored = read<Song[]>(songsKey(group)) ?? read<Song[]>(OLD_SONGS_KEY);
  const ver = read<number>(SEED_VER_KEY) ?? 1;
  if (!stored) {
    write(SEED_VER_KEY, SEED_VERSION);
    return seedSongs();
  }
  // Le canzoni salvate col formato vecchio passano al nuovo (persone + "anche da solo").
  if (ver >= SEED_VERSION) return stored.map(normalizeSong);
  const updated = applySeed(stored, seed as unknown as Song[]);
  write(songsKey(group), updated);
  write(SEED_VER_KEY, SEED_VERSION);
  return updated;
}
export const saveSongs = (group: string, songs: Song[]) => write(songsKey(group), songs);

/**
 * Lo stato della serata vale solo per il giorno della serata (da mezzogiorno a mezzogiorno, vedi nightDay):
 * il giorno dopo le canzoni viste ripartono da zero. La serata al locale in corso e il registro restano.
 */
export function loadNight(group: string | null): NightState {
  const raw = group
    ? (read<Record<string, unknown>>(nightKey(group)) ??
      (group === FAMILY_GROUP_ID ? read<Record<string, unknown>>(OLD_NIGHT_KEY) : null))
    : null;
  // Formato vecchio (prima della sync della serata): seen era un elenco di id.
  const n: NightState | null = isNight(raw)
    ? raw
    : raw && Array.isArray(raw.seen)
      ? {
          ...emptyNight(String(raw.date), raw.serata !== false),
          seen: Object.fromEntries((raw.seen as string[]).map((id) => [id, 1])),
          draws: Number(raw.draws) || 0,
        }
      : null;
  return freshNight(n);
}

/** Porta la serata a oggi: chiude quella dimenticata aperta e azzera le canzoni viste se è un altro giorno. */
export function freshNight(n: NightState | null, now = Date.now()): NightState {
  const day = nightDay(now);
  if (!n) return emptyNight(day);
  const x = expireLive(n, now);
  if (x.date === day) return x;
  return { ...emptyNight(day, x.serata, x.serataAt), live: x.live, history: x.history, ...(x.next ? { next: x.next } : {}) };
}
export const saveNight = (group: string, n: NightState) => write(nightKey(group), n);

export type Theme = 'day' | 'night';
export function loadTheme(): Theme {
  const t = read<Theme>(THEME_KEY);
  if (t === 'day' || t === 'night') return t;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
}
export const saveTheme = (t: Theme) => write(THEME_KEY, t);

/** Filtro "Solo tonalità originale": solo su questo telefono (dipende dal karaoke in cui si è). */
export const loadOnlyOriginal = () => read<boolean>(ORIGINAL_KEY) === true;
export const saveOnlyOriginal = (v: boolean) => write(ORIGINAL_KEY, v);

/** Chi sono io su questo telefono (id di un componente del gruppo). Solo su questo telefono. */
const ME_KEY = 'karaoke.me.v1';
export const loadMe = () => read<string>(ME_KEY);
export const saveMe = (id: string | null) => write(ME_KEY, id);

/** Versione semplice (testi più grandi, parole al posto delle icone): solo su questo telefono. */
const SIMPLE_KEY = 'karaoke.simple.v1';
export const loadSimple = () => read<boolean>(SIMPLE_KEY) === true;
export const saveSimple = (v: boolean) => write(SIMPLE_KEY, v);

/** Pagine di cui si è già vista la guida (parte da sola solo la prima volta). Solo su questo telefono. */
const TOUR_KEY = 'karaoke.tour.v1';
export const loadTourSeen = (): string[] => {
  const v = read<string[]>(TOUR_KEY);
  return Array.isArray(v) ? v : [];
};
export const saveTourSeen = (v: string[]) => write(TOUR_KEY, v);
