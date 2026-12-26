// Sync tra i telefoni: parla con /api/sync (vedi api/sync.ts).
import { isGroupInfo, type GroupInfo } from './group';
import { songVersion } from './merge';
import type { NightState } from './night';
import type { Song } from './types';

/** La chiave di famiglia (nome storico della chiave: "codice famiglia"). */
const CODE_KEY = 'karaoke.family.v1';
/** Il gruppo della chiave, come l'ha detto il server l'ultima volta (serve anche offline). */
const GROUP_KEY = 'karaoke.group.v1';

export function loadGroup(): GroupInfo | null {
  try {
    const g = JSON.parse(localStorage.getItem(GROUP_KEY) ?? 'null');
    return isGroupInfo(g) ? g : null;
  } catch {
    return null;
  }
}

export function saveGroup(g: GroupInfo | null) {
  try {
    if (g) localStorage.setItem(GROUP_KEY, JSON.stringify(g));
    else localStorage.removeItem(GROUP_KEY);
  } catch {
    /* storage bloccato */
  }
}

export type SyncStatus =
  | 'off' // nessuna chiave di famiglia: nessuna canzone
  | 'syncing'
  | 'ok'
  | 'offline' // niente rete: riprova da sola quando torna
  | 'wrong_code'
  | 'not_configured' // manca FAMILY_CODE su Vercel
  | 'error';

export function getCode(): string {
  try {
    return localStorage.getItem(CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setCode(code: string) {
  try {
    if (code) localStorage.setItem(CODE_KEY, code);
    else localStorage.removeItem(CODE_KEY);
  } catch {
    /* storage bloccato */
  }
}

/** Firma dell'elenco: cambia solo se cambia qualche canzone. */
export const signature = (songs: Song[]) =>
  songs
    .map((s) => `${s.id}:${songVersion(s)}`)
    .sort()
    .join('|');

export async function syncAll(
  songs: Song[],
  night: NightState,
  code: string,
): Promise<{ status: SyncStatus; songs?: Song[]; night?: NightState; group?: GroupInfo; detail?: string }> {
  if (!code) return { status: 'off' };
  if (!navigator.onLine) return { status: 'offline' };
  try {
    // Il codice va nel corpo, non in un header: gli header non accettano lettere accentate.
    const r = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, songs, night }),
    });
    if (r.status === 401) return { status: 'wrong_code' };
    if (r.status === 503) return { status: 'not_configured' };
    if (!r.ok) {
      const body = (await r.json().catch(() => ({}))) as { error?: string };
      return { status: 'error', detail: `${r.status}${body.error ? ` ${body.error}` : ''}` };
    }
    const body = (await r.json()) as { songs: Song[]; night?: NightState; group?: unknown };
    if (!isGroupInfo(body.group)) return { status: 'error', detail: 'gruppo mancante nella risposta' };
    return { status: 'ok', songs: body.songs, night: body.night, group: body.group };
  } catch (e) {
    return navigator.onLine ? { status: 'error', detail: String((e as Error)?.message ?? e) } : { status: 'offline' };
  }
}

export const statusText: Record<SyncStatus, string> = {
  off: 'Inserisci la chiave di famiglia',
  syncing: 'Sincronizzo…',
  ok: 'Sincronizzato',
  offline: 'Senza rete: sincronizzo appena torna',
  wrong_code: 'Chiave di famiglia sbagliata',
  not_configured: 'Sync non ancora attivata sul server',
  error: 'Sync non riuscita, riprovo tra poco',
};

/** "Crea la tua famiglia": chiede al server di creare il gruppo (vedi api/family.ts). */
export async function createFamily(data: {
  name: string;
  code: string;
  members: string[];
  invite: string;
}): Promise<{ group?: GroupInfo; error?: string; detail?: string }> {
  if (!navigator.onLine) return { error: 'offline' };
  try {
    const r = await fetch('/api/family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = (await r.json().catch(() => ({}))) as { group?: unknown; error?: string; detail?: string };
    if (r.ok && isGroupInfo(body.group)) return { group: body.group };
    return { error: body.error, detail: body.error ? undefined : String(r.status) };
  } catch (e) {
    return navigator.onLine ? { error: undefined, detail: String((e as Error)?.message ?? e) } : { error: 'offline' };
  }
}
