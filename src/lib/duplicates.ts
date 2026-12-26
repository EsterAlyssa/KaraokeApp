// Controllo dei doppioni quando si aggiunge (o si rinomina) una canzone.
import type { Song } from './types';

/** Testo confrontabile: senza accenti, maiuscole, punteggiatura e spazi doppi. */
const clean = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Quante lettere cambiano tra due testi (distanza di Levenshtein). */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Titoli quasi uguali: un errore di battitura (due se il titolo è lungo). I titoli corti devono coincidere. */
function almost(a: string, b: string): boolean {
  const len = Math.min(a.length, b.length);
  const max = len >= 14 ? 2 : len >= 6 ? 1 : 0;
  return max > 0 && Math.abs(a.length - b.length) <= max && distance(a, b) <= max;
}

/** Stesso artista anche se uno dei due è scritto a metà ("Celentano" = "Adriano Celentano"). */
function sameArtist(a: string, b: string): boolean {
  const [x, y] = [a.split(' '), b.split(' ')];
  const [few, many] = x.length <= y.length ? [x, y] : [y, x];
  return few.every((w) => many.includes(w));
}

export type Duplicate = {
  song: Song;
  /** true = è proprio lei (titolo e artista): non si salva. false = forse: si avvisa e si può salvare. */
  sure: boolean;
};

/**
 * La canzone è già in lista?
 * - stesso titolo e stesso artista (o artista vuoto in tutte e due): sicuro;
 * - stesso titolo ma artista diverso o mancante, oppure titolo quasi uguale dello stesso artista: forse.
 */
export function findDuplicate(songs: Song[], title: string, artist: string, exceptId?: string): Duplicate | null {
  const t = clean(title);
  const a = clean(artist);
  if (!t) return null;
  let maybe: Song | null = null;
  for (const s of songs) {
    if (s.id === exceptId) continue;
    const st = clean(s.title);
    const sa = clean(s.artist);
    const bothArtists = !!a && !!sa;
    if (st === t) {
      if (bothArtists ? sameArtist(a, sa) : a === sa) return { song: s, sure: true };
      maybe ??= s;
    } else if (bothArtists && sameArtist(a, sa) && almost(st, t)) {
      maybe ??= s;
    }
  }
  return maybe && { song: maybe, sure: false };
}
