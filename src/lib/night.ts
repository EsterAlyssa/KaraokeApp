// La "serata": cosa si è già visto stasera, la serata al locale in corso e il registro delle serate.
// Condivisa tra i telefoni con la sync (vedi api/sync.ts). Usata sia dall'app sia dal server.
import type { PersonId } from './types';

/** Una canzone cantata durante una serata al locale. */
export interface SungEntry {
  id: string; // id della canzone
  at: number; // quando (ms)
  who: PersonId[]; // chi l'ha cantata (le persone scelte in "Chi canta?")
  // Copia di titolo, artista e tonalità di quel momento: il registro resta leggibile anche se la canzone cambia.
  title: string;
  artist: string;
  key: number;
  /** Tolta perché segnata per sbaglio (ms). Resta come "lapide": così la sync non la fa ricomparire. */
  removed?: number;
}

/** "Dopo": canzone messa da parte stasera, la pesca la ripropone per prima. */
export interface LaterMark {
  at: number; // ultima modifica (ms): vince la più recente
  on: boolean; // false = tolta (cantata o tolta a mano)
  /** Numero di pescata in cui è stata messa da parte: torna da quella dopo la prossima. */
  draw: number;
}

/** Dati della serata al locale (inizia con "Inizia serata", finisce con "Chiudi serata"). */
export interface NightInfo {
  id: string;
  startedAt: number;
  locale: string;
  paese: string;
  dj: string;
  /** Quando sono stati cambiati locale/paese/DJ (ms): vince l'ultima modifica. */
  infoAt: number;
  /** Canzoni cantate, per chiave `${id}:${at}` (così l'unione tra telefoni è una semplice somma). */
  sung: Record<string, SungEntry>;
}
export interface LiveNight extends NightInfo {
  later: Record<string, LaterMark>;
}
export interface PastNight extends NightInfo {
  closedAt: number;
  /** true = chiusa da sola a mezzogiorno (nessuno ha premuto "Chiudi serata"). */
  auto?: boolean;
  /**
   * Serata eliminata dal registro (ms): resta nel file come "lapide", così la sync non la fa ricomparire.
   * Non si mostra da nessuna parte (pastNights la salta).
   */
  removed?: number;
}

export interface NightState {
  /** "Giorno" della serata (YYYY-MM-DD), da mezzogiorno a mezzogiorno: vedi nightDay. */
  date: string;
  /** Canzoni già viste stasera: id -> quando (ms). */
  seen: Record<string, number>;
  /** Quando si è fatto "Ricomincia la serata" (ms): le canzoni viste prima non contano più. */
  resetAt: number;
  /** Numero di pescate della serata (per la regola "ogni 5ª"). */
  draws: number;
  /** Modalità serata: niente ripetizioni. */
  serata: boolean;
  /** Quando è stato cambiato l'interruttore serata (ms): vince l'ultima scelta. */
  serataAt: number;
  // Campi aggiunti il 2026-12-05: facoltativi, le versioni vecchie dell'app non li conoscono.
  /** Serata al locale in corso (null/assente = nessuna). */
  live?: LiveNight | null;
  /** Registro delle serate chiuse, dalla più recente. */
  history?: PastNight[];
  // Campo aggiunto il 2026-12-06 (facoltativo come i due sopra).
  /** "La prossima volta facciamo questa?": stella dalla lista senza una serata in corso. All'inizio della
   *  serata finiscono tra quelle per dopo. id -> segno (vince la modifica più recente). */
  next?: Record<string, NextMark>;
}

/** Canzone segnata per la prossima serata. */
export interface NextMark {
  at: number; // ultima modifica (ms)
  on: boolean; // false = tolta (o passata alla serata)
}

const HOUR = 3_600_000;
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Le serate sono a cavallo della mezzanotte: il "giorno" della serata va da mezzogiorno a mezzogiorno.
 * Sabato 23:30 e domenica 01:00 sono la stessa serata (sabato).
 */
export const nightDay = (t = Date.now()) => ymd(new Date(t - 12 * HOUR));

/** Una serata dimenticata aperta si chiude da sola il mezzogiorno dopo. */
export function liveDeadline(startedAt: number): number {
  const d = new Date(startedAt - 12 * HOUR);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12).getTime();
}

export const emptyNight = (date: string, serata = true, serataAt = 0): NightState => ({
  date,
  seen: {},
  resetAt: 0,
  draws: 0,
  serata,
  serataAt,
});

export const seenIds = (n: NightState) => Object.keys(n.seen);

export const markSeen = (n: NightState, id: string, now = Date.now()): NightState => ({
  ...n,
  seen: { ...n.seen, [id]: now },
});

export const restartNight = (n: NightState, now = Date.now()): NightState => ({ ...n, seen: {}, resetAt: now });

/** Il registro con la serata in corso esclusa. */
export const historyOf = (n: NightState) => n.history ?? [];
/** Il registro da mostrare: senza le serate eliminate. */
export const pastNights = (n: NightState) => historyOf(n).filter((p) => !p.removed);

/** Elimina una serata dal registro (resta come lapide: vedi PastNight.removed). */
export const removeNight = (n: NightState, nightId: string, now = Date.now()): NightState => ({
  ...n,
  history: historyOf(n).map((p) => (p.id === nightId ? { ...p, removed: now } : p)),
});

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** "Inizia serata": serata nuova, e le canzoni viste prima tornano in pesca. */
export function startLive(n: NightState, info: { locale: string; paese: string; dj: string }, now = Date.now()): NightState {
  // Le canzoni segnate per la prossima serata diventano quelle "per dopo" di stasera.
  const ids = nextIds(n);
  const later = Object.fromEntries(ids.map((id) => [id, { at: now, on: true, draw: 0 }]));
  const live: LiveNight = { id: newId(), startedAt: now, ...info, infoAt: now, sung: {}, later };
  const next = ids.length ? { ...n.next, ...Object.fromEntries(ids.map((id) => [id, { at: now, on: false }])) } : n.next;
  return { ...restartNight(n, now), live, ...(next ? { next } : {}) };
}

/** Stella dalla lista senza serata: segna (o toglie) una canzone per la prossima serata. */
export const setNext = (n: NightState, id: string, on: boolean, now = Date.now()): NightState => ({
  ...n,
  next: { ...n.next, [id]: { at: now, on } },
});

/** Canzoni segnate per la prossima serata, dalla prima segnata. */
export const nextIds = (n: NightState) =>
  Object.entries(n.next ?? {})
    .filter(([, m]) => m.on)
    .sort((a, b) => a[1].at - b[1].at)
    .map(([id]) => id);

const toPast = (l: LiveNight, closedAt: number, auto: boolean): PastNight => {
  const { later: _later, ...rest } = l;
  return auto ? { ...rest, closedAt, auto } : { ...rest, closedAt };
};

/** "Chiudi serata": va nel registro e le canzoni tornano tutte in pesca. */
export function closeLive(n: NightState, now = Date.now()): NightState {
  if (!n.live) return n;
  return {
    ...restartNight(n, now),
    live: null,
    history: mergeHistory([toPast(n.live, now, false)], historyOf(n)),
  };
}

/** Chiude da sola la serata se è passato il mezzogiorno dopo (uguale su tutti i telefoni). */
export function expireLive(n: NightState, now = Date.now()): NightState {
  if (!n.live) return n;
  const end = liveDeadline(n.live.startedAt);
  if (now < end) return n;
  return { ...n, live: null, history: mergeHistory([toPast(n.live, end, true)], historyOf(n)) };
}

/** Segna una canzone cantata nella serata in corso (e la toglie da quelle per dopo). */
export function addSung(n: NightState, e: SungEntry): NightState {
  if (!n.live) return n;
  const later = n.live.later[e.id];
  return {
    ...n,
    live: {
      ...n.live,
      sung: { ...n.live.sung, [`${e.id}:${e.at}`]: e },
      later: later?.on ? { ...n.live.later, [e.id]: { ...later, on: false, at: e.at } } : n.live.later,
    },
  };
}

export function setLater(n: NightState, id: string, on: boolean, draw: number, now = Date.now()): NightState {
  if (!n.live) return n;
  return { ...n, live: { ...n.live, later: { ...n.live.later, [id]: { at: now, on, draw } } } };
}

/** Canzoni messe da parte, dalla prima messa da parte. */
export const laterIds = (n: NightState) =>
  n.live
    ? Object.entries(n.live.later)
        .filter(([, m]) => m.on)
        .sort((a, b) => a[1].at - b[1].at)
        .map(([id]) => id)
    : [];

/** Canzoni cantate (senza quelle tolte), in ordine di tempo. */
export const sungList = (x: NightInfo) => Object.values(x.sung).filter((e) => !e.removed).sort((a, b) => a.at - b.at);

/** Quante canzoni cantate (senza quelle tolte). */
export const sungCount = (x: NightInfo) => sungList(x).length;

/** Toglie una canzone segnata per sbaglio, dalla serata in corso o da una del registro. */
export function removeSung(n: NightState, nightId: string, key: string, now = Date.now()): NightState {
  const drop = <T extends NightInfo>(x: T): T =>
    x.sung[key] ? { ...x, sung: { ...x.sung, [key]: { ...x.sung[key], removed: now } } } : x;
  if (n.live?.id === nightId) {
    const e = n.live.sung[key];
    // Stasera torna in pesca (se non è stata cantata un'altra volta).
    const still = e && sungList(n.live).some((x) => x.id === e.id && `${x.id}:${x.at}` !== key);
    const seen = { ...n.seen };
    if (e && !still) delete seen[e.id];
    return { ...n, seen, live: drop(n.live) };
  }
  return { ...n, history: historyOf(n).map((p) => (p.id === nightId ? drop(p) : p)) };
}

// ---------- unione tra telefoni ----------

/** Somma delle cantate; una canzone tolta su un telefono resta tolta per tutti. */
function mergeSung(a: Record<string, SungEntry>, b: Record<string, SungEntry>) {
  const out = { ...a };
  for (const [k, e] of Object.entries(b)) if (!out[k] || !out[k].removed) out[k] = e;
  return out;
}

function mergeInfo<T extends NightInfo>(a: T, b: T): Omit<T, 'sung'> & { sung: Record<string, SungEntry> } {
  const info = b.infoAt > a.infoAt ? b : a;
  return { ...a, locale: info.locale, paese: info.paese, dj: info.dj, infoAt: info.infoAt, sung: mergeSung(a.sung, b.sung) };
}

function mergeLater<M extends { at: number }>(a: Record<string, M>, b: Record<string, M>) {
  const out = { ...a };
  for (const [id, m] of Object.entries(b)) if (!out[id] || m.at > out[id].at) out[id] = m;
  return out;
}

/** Registro: unione per id della serata; dalla più recente. */
export function mergeHistory(a: PastNight[], b: PastNight[]): PastNight[] {
  const byId = new Map<string, PastNight>();
  for (const p of [...a, ...b]) {
    const cur = byId.get(p.id);
    if (!cur) {
      byId.set(p.id, p);
      continue;
    }
    // Chiusa a mano vince su chiusa da sola; poi la chiusura più recente.
    const closer = !!cur.auto !== !!p.auto ? (cur.auto ? p : cur) : p.closedAt > cur.closedAt ? p : cur;
    // Eliminata su un telefono = eliminata per tutti.
    const removed = Math.max(cur.removed ?? 0, p.removed ?? 0) || undefined;
    byId.set(p.id, {
      ...mergeInfo(cur, p),
      closedAt: closer.closedAt,
      ...(closer.auto ? { auto: true } : { auto: undefined }),
      ...(removed ? { removed } : { removed: undefined }),
    });
  }
  return [...byId.values()]
    .map((p) => {
      const { auto, removed, ...rest } = p;
      return { ...rest, ...(auto ? { auto } : {}), ...(removed ? { removed } : {}) };
    })
    .sort((x, y) => y.startedAt - x.startedAt);
}

/** Serata in corso e registro: due telefoni possono averli diversi (offline). */
function mergeLive(a: NightState, b: NightState): Pick<NightState, 'live' | 'history'> {
  let history = mergeHistory(historyOf(a), historyOf(b));
  const closed = new Set(history.map((p) => p.id));
  const lives = [a.live, b.live].filter((l): l is LiveNight => !!l);
  // Una serata già chiusa su un telefono: quello che l'altro ha segnato dopo finisce nel registro.
  for (const l of lives.filter((x) => closed.has(x.id))) {
    const p = history.find((x) => x.id === l.id)!;
    history = mergeHistory(history, [{ ...p, sung: mergeSung(p.sung, l.sung) }]);
  }
  const open = lives.filter((x) => !closed.has(x.id));
  if (open.length === 0) return { live: null, history };
  if (open.length === 1) return { live: open[0], history };
  const [x, y] = open;
  if (x.id === y.id) return { live: { ...mergeInfo(x, y), later: mergeLater(x.later, y.later) }, history };
  // Due serate diverse iniziate offline sui due telefoni: resta la più recente;
  // la più vecchia, se ha canzoni, va nel registro chiusa quando è iniziata l'altra.
  const [older, newer] = x.startedAt <= y.startedAt ? [x, y] : [y, x];
  if (sungCount(older)) history = mergeHistory(history, [toPast(older, newer.startedAt, false)]);
  return { live: newer, history };
}

/** Unione di due serate. Regole: vedi CLAUDE.md, "Sync tra i telefoni". */
export function mergeNight(a: NightState, b: NightState): NightState {
  const extra = mergeLive(a, b);
  const next = a.next || b.next ? mergeLater(a.next ?? {}, b.next ?? {}) : undefined;
  const withExtra = (n: NightState): NightState => ({
    ...n,
    live: extra.live,
    history: extra.history,
    ...(next ? { next } : {}),
  });
  if (a.date !== b.date) {
    // Giorni diversi: vale la serata più recente. Si tiene però l'ultima scelta sull'interruttore.
    const newer = a.date > b.date ? a : b;
    const older = newer === a ? b : a;
    return withExtra(
      older.serataAt > newer.serataAt ? { ...newer, serata: older.serata, serataAt: older.serataAt } : newer,
    );
  }
  const resetAt = Math.max(a.resetAt, b.resetAt);
  const seen: Record<string, number> = {};
  for (const src of [a.seen, b.seen]) {
    for (const [id, t] of Object.entries(src)) {
      if (t > resetAt && t > (seen[id] ?? 0)) seen[id] = t;
    }
  }
  const sw = a.serataAt >= b.serataAt ? a : b;
  return withExtra({
    date: a.date,
    seen,
    resetAt,
    draws: Math.max(a.draws, b.draws),
    serata: sw.serata,
    serataAt: sw.serataAt,
  });
}

const sungSig = (x: NightInfo) =>
  Object.entries(x.sung)
    .map(([k, e]) => (e.removed ? `${k}x` : k))
    .sort();

const liveSig = (l: LiveNight | null | undefined) =>
  l ? [l.id, l.infoAt, sungSig(l), Object.entries(l.later).map(([k, m]) => `${k}${m.at}${m.on}`).sort()] : null;

/** Firma della serata: cambia solo se cambia qualcosa che conta. */
/**
 * Firma per decidere se sincronizzare/salvare: come nightSignature ma senza il numero di pescate.
 * Pescare da sola non fa partire la sync (ogni salvataggio sul Blob consuma il limite gratuito):
 * il contatore viaggia insieme alla prossima modifica vera.
 */
export const nightSyncSignature = (n: NightState) => nightSignature({ ...n, draws: 0 });

export const nightSignature = (n: NightState) =>
  JSON.stringify([
    n.date,
    n.resetAt,
    n.draws,
    n.serata,
    n.serataAt,
    Object.entries(n.seen).sort(),
    liveSig(n.live),
    historyOf(n).map((p) => [p.id, p.closedAt, !!p.auto, p.infoAt, sungSig(p), p.removed ?? 0]),
    Object.entries(n.next ?? {}).map(([k, m]) => `${k}${m.at}${m.on}`).sort(),
  ]);

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function isInfo(x: unknown): x is NightInfo {
  const n = x as NightInfo;
  return (
    isObj(n) &&
    typeof n.id === 'string' &&
    typeof n.startedAt === 'number' &&
    typeof n.locale === 'string' &&
    typeof n.paese === 'string' &&
    typeof n.dj === 'string' &&
    typeof n.infoAt === 'number' &&
    isObj(n.sung) &&
    Object.values(n.sung).every(
      (e) => isObj(e) && typeof e.id === 'string' && typeof e.at === 'number' && Array.isArray(e.who) && typeof e.title === 'string',
    )
  );
}

export function isNight(x: unknown): x is NightState {
  const n = x as NightState;
  return (
    !!n &&
    typeof n.date === 'string' &&
    typeof n.seen === 'object' &&
    n.seen !== null &&
    !Array.isArray(n.seen) &&
    typeof n.resetAt === 'number' &&
    typeof n.draws === 'number' &&
    typeof n.serata === 'boolean' &&
    typeof n.serataAt === 'number' &&
    (n.live == null || (isInfo(n.live) && isObj(n.live.later))) &&
    (n.next === undefined || isObj(n.next)) &&
    (n.history === undefined ||
      (Array.isArray(n.history) && n.history.every((p) => isInfo(p) && typeof p.closedAt === 'number')))
  );
}
