import { MOODS, type Song } from './types';

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Giorni passati dall'ultima volta cantata; null = mai cantata. */
export function daysSince(lastSung: string | null): number | null {
  if (!lastSung) return null;
  const [y, m, d] = lastSung.split('-').map(Number);
  const then = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.round((start - then) / 86_400_000));
}

export function relDays(d: number | null): string {
  if (d == null) return 'Mai cantata';
  if (d === 0) return 'Oggi';
  if (d === 1) return 'Ieri';
  if (d < 7) return `${d} giorni fa`;
  if (d < 30) {
    const w = Math.round(d / 7);
    return w === 1 ? '1 settimana fa' : `${w} settimane fa`;
  }
  if (d < 365) {
    const m = Math.round(d / 30);
    return m === 1 ? '1 mese fa' : `${m} mesi fa`;
  }
  return 'Più di un anno fa';
}

export const keyText = (k: number) => (k === 0 ? 'Originale' : k > 0 ? `+${k}` : `−${Math.abs(k)}`);


export const moodText = (s: Song) =>
  s.moods.map((id) => MOODS.find((x) => x.id === id)?.name ?? id).join(' · ');

// ---------- serate ----------

/** Data del "giorno" della serata (da mezzogiorno a mezzogiorno): sabato 01:00 è ancora venerdì sera. */
const nightDate = (t: number) => new Date(t - 12 * 3_600_000);

/** "Sabato 28 novembre" */
export function nightTitle(startedAt: number): string {
  const s = nightDate(startedAt).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Pezzi per il "calendarietto" del registro: { dow: 'sab', day: '28', mon: 'nov' } */
export function nightBadge(startedAt: number) {
  const d = nightDate(startedAt);
  return {
    dow: d.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', ''),
    day: String(d.getDate()),
    mon: d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', ''),
  };
}

/** "22:40" */
export const hm = (t: number) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

/** "Ester", "Ester e Mamma", "Ester, Mamma e Vale" */
export const joinNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;

export const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);
