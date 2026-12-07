// Funzione Vercel: POST /api/sync
// Il telefono manda la chiave di famiglia, le sue canzoni (e la serata). Il server trova il gruppo
// della chiave, unisce con le canzoni salvate PER QUEL GRUPPO (Vercel Blob privato "karaoke-canzoni")
// e restituisce il risultato unito, insieme al gruppo (id, nome, componenti).
//
// Corpo: { code, songs: Song[], night?: NightState }   ->   { songs, night?, group }
//
// File nel Blob:
//   karaoke/groups.json            i gruppi: { groups: [{ id, name, codeHash, folder?, members }] }
//                                  codeHash = SHA-256 della chiave normalizzata (npm run group-hash -- "chiave")
//   <folder>/state.json            canzoni + serata del gruppo in un solo file: { songs, night }
//                                  (folder di base: karaoke/groups/<id>). Un file solo = metà delle letture e
//                                  delle scritture: il piano gratuito di Vercel Blob ha 2.000 scritture al mese.
//   <folder>/songs.json, night.json  formato di prima del 2026-12-07: letti solo se state.json non c'è ancora.
// Il gruppo "famiglia" usa folder "karaoke" (i file di prima dei gruppi, nessuna migrazione).
//
// Variabili d'ambiente su Vercel:
//   BLOB_READ_WRITE_TOKEN  creata da Vercel collegando lo store Blob al progetto
//   FAMILY_CODE            la chiave di famiglia scelta da Ester (da impostare a mano): se groups.json non ha
//                          il gruppo "famiglia", il server lo crea con questa chiave e i 4 componenti di base.
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { FAMILY_GROUP_ID, isGroupId, isMember, type GroupInfo } from '../src/lib/group.js';
// Estensione .js obbligatoria: sul server Node risolve gli import ESM alla lettera.
import { mergeSongs, sameSongs } from '../src/lib/merge.js';
import { isNight, mergeNight, nightSyncSignature, type NightState } from '../src/lib/night.js';
import { PEOPLE, type Song } from '../src/lib/types.js';

const GROUPS_PATH = 'karaoke/groups.json';
const MAX_TRIES = 4;

interface StoredGroup extends GroupInfo {
  codeHash: string;
  /** Cartella del Blob con canzoni e serata del gruppo. Di base karaoke/groups/<id>. */
  folder?: string;
}
interface GroupsDoc {
  groups: StoredGroup[];
}

const folderOf = (g: StoredGroup) => g.folder || `karaoke/groups/${g.id}`;
const publicGroup = (g: StoredGroup): GroupInfo => ({ id: g.id, name: g.name, members: g.members });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

function isSong(x: unknown): x is Song {
  const s = x as Song;
  return (
    !!s &&
    typeof s.id === 'string' &&
    typeof s.title === 'string' &&
    typeof s.artist === 'string' &&
    typeof s.key === 'number' &&
    // "Chi canta": formato nuovo (people/solo) e/o vecchio (singers), vedi src/lib/people.ts
    (Array.isArray(s.singers) || (Array.isArray(s.people) && Array.isArray(s.solo))) &&
    Array.isArray(s.moods) &&
    typeof s.score === 'number'
  );
}

/** Confronto tollerante: spazi ai lati, maiuscole e accenti scritti in modi diversi non contano. */
const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();

/** La chiave non si salva mai in chiaro: nel Blob c'è solo la sua impronta SHA-256. */
async function hashCode(code: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(code)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const validGroup = (g: StoredGroup) =>
  !!g && isGroupId(g.id) && typeof g.codeHash === 'string' && Array.isArray(g.members) && g.members.every(isMember);

/**
 * Trova il gruppo della chiave. Se la chiave è FAMILY_CODE e il gruppo "famiglia" non c'è ancora
 * (o la chiave su Vercel è cambiata), lo crea/aggiorna in groups.json.
 */
/** groups.json cambia quasi mai: lo tengo in memoria qualche minuto (meno letture sul Blob). */
const GROUPS_TTL_MS = 10 * 60_000;
let groupsCache: { groups: StoredGroup[]; at: number } | null = null;

async function findGroup(code: string): Promise<StoredGroup | 'not_configured' | null> {
  const hash = await hashCode(code);
  if (groupsCache && Date.now() - groupsCache.at < GROUPS_TTL_MS) {
    const hit = groupsCache.groups.find((g) => g.codeHash === hash);
    if (hit) return hit;
  }
  const { value, etag } = await readDoc<GroupsDoc>(GROUPS_PATH);
  const groups = (Array.isArray(value?.groups) ? value.groups : []).filter((g) => {
    if (validGroup(g)) return true;
    console.error('[sync] gruppo non valido in groups.json', JSON.stringify(g).slice(0, 200));
    return false;
  });
  groupsCache = { groups, at: Date.now() };
  const found = groups.find((g) => g.codeHash === hash);
  if (found) return found;

  const familyCode = process.env.FAMILY_CODE;
  if (!familyCode) return groups.length ? null : 'not_configured';
  if (norm(code) !== norm(familyCode)) return null;

  const old = groups.find((g) => g.id === FAMILY_GROUP_ID);
  const family: StoredGroup = old
    ? { ...old, codeHash: hash }
    : { id: FAMILY_GROUP_ID, name: 'Famiglia', codeHash: hash, folder: 'karaoke', members: PEOPLE };
  try {
    groupsCache = null;
    await writeDoc(GROUPS_PATH, { groups: [...groups.filter((g) => g !== old), family] }, etag);
    console.warn(`[sync] gruppo "${FAMILY_GROUP_ID}" ${old ? 'aggiornato con la nuova chiave' : 'creato'}`);
  } catch (e) {
    // Un altro telefono l'ha appena scritto: va bene lo stesso, al prossimo giro lo trova.
    console.warn('[sync] groups.json non salvato', e);
  }
  return family;
}

async function readDoc<T>(path: string): Promise<{ value: T | null; etag: string | null }> {
  const r = await get(path, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return { value: null, etag: null };
  return { value: JSON.parse(await new Response(r.stream).text()) as T, etag: r.blob.etag };
}

async function writeDoc(path: string, value: unknown, etag: string | null) {
  await put(path, JSON.stringify(value), {
    access: 'private',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    ...(etag ? { ifMatch: etag } : {}),
  });
}

interface State {
  songs: Song[];
  night: NightState | null;
}

/** Canzoni e serata salvate. Se state.json non c'è ancora, le prendo dai due file di prima. */
async function readState(folder: string): Promise<{ value: State | null; etag: string | null }> {
  const r = await readDoc<State>(`${folder}/state.json`);
  if (r.value) return r;
  const [songs, night] = await Promise.all([
    readDoc<Song[]>(`${folder}/songs.json`),
    readDoc<NightState>(`${folder}/night.json`),
  ]);
  if (!songs.value && !night.value) return { value: null, etag: null };
  console.warn(`[sync] ${folder}: state.json creato dai file di prima`);
  return { value: { songs: songs.value ?? [], night: night.value }, etag: null };
}

function mergeState(stored: State, incoming: State): State {
  return {
    songs: mergeSongs(stored.songs, incoming.songs),
    night: stored.night && incoming.night ? mergeNight(stored.night, incoming.night) : (incoming.night ?? stored.night),
  };
}

/** Uguali per la sync: il solo numero di pescate non vale un salvataggio (viaggia con la prossima modifica). */
const sameState = (a: State, b: State) =>
  sameSongs(a.songs, b.songs) &&
  (a.night && b.night ? nightSyncSignature(a.night) === nightSyncSignature(b.night) : a.night === b.night);

/**
 * Legge, unisce con quello del telefono e salva solo se è cambiato qualcosa.
 * Scrittura "ottimistica": se l'altro telefono ha salvato nel frattempo, rilegge e riunisce.
 */
async function syncState(folder: string, incoming: State): Promise<State> {
  const path = `${folder}/state.json`;
  for (let i = 0; i < MAX_TRIES; i++) {
    const { value: stored, etag } = await readState(folder);
    const merged = stored == null ? incoming : mergeState(stored, incoming);
    if (stored != null && etag && sameState(stored, merged)) return merged;
    try {
      // Senza etag (file nuovo): ifMatch non si può usare, salvo e basta.
      await writeDoc(path, merged, etag);
      return merged;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) {
        console.warn(`[sync] ${path}: ETag cambiato (tentativo ${i + 1}), rileggo e riunisco`);
        continue;
      }
      throw e;
    }
  }
  // Ultima spiaggia: rileggo, riunisco e salvo senza controllo (con due telefoni il rischio è minimo).
  console.warn(`[sync] ${path}: ETag sempre diverso, salvo senza controllo`);
  const { value: stored } = await readState(folder);
  const merged = stored == null ? incoming : mergeState(stored, incoming);
  await writeDoc(path, merged, null);
  return merged;
}

export async function POST(request: Request) {
  let group: StoredGroup;
  let songs: Song[];
  let night: NightState | null = null;
  try {
    const body = (await request.json()) as { songs?: unknown; code?: unknown; night?: unknown };
    // Il codice arriva nel corpo (accetta lettere accentate); l'header resta per le versioni vecchie dell'app.
    const code = typeof body.code === 'string' ? body.code : (request.headers.get('x-family-code') ?? '');
    if (!norm(code)) return json({ error: 'wrong_code' }, 401);
    let found: Awaited<ReturnType<typeof findGroup>>;
    try {
      found = await findGroup(code);
    } catch (e) {
      console.error('[sync] errore di lettura dei gruppi', e);
      return json({ error: 'storage', detail: String((e as Error)?.message ?? e).slice(0, 200) }, 500);
    }
    if (found === 'not_configured') return json({ error: 'not_configured' }, 503);
    if (!found) return json({ error: 'wrong_code' }, 401);
    group = found;
    if (!Array.isArray(body.songs) || body.songs.length > 5000) return json({ error: 'bad_request' }, 400);
    const bad = body.songs.find((s) => !isSong(s));
    if (bad) {
      console.error('[sync] canzone non valida', JSON.stringify(bad).slice(0, 300));
      return json({ error: 'bad_request' }, 400);
    }
    songs = body.songs as Song[];
    // La serata è facoltativa: le versioni vecchie dell'app non la mandano.
    if (body.night !== undefined) {
      if (!isNight(body.night)) {
        console.error('[sync] serata non valida', JSON.stringify(body.night).slice(0, 300));
        return json({ error: 'bad_request' }, 400);
      }
      night = body.night;
    }
  } catch (e) {
    console.error('[sync] corpo non leggibile', e);
    return json({ error: 'bad_request' }, 400);
  }

  try {
    const merged = await syncState(folderOf(group), { songs, night });
    const mergedSongs = merged.songs;
    // Alle versioni vecchie dell'app (senza serata) non rimando la serata, come prima.
    const mergedNight = night ? merged.night : null;
    const g = publicGroup(group);
    return json(mergedNight ? { songs: mergedSongs, night: mergedNight, group: g } : { songs: mergedSongs, group: g });
  } catch (e) {
    console.error('[sync] errore di lettura/scrittura del Blob', e);
    return json({ error: 'storage', detail: String((e as Error)?.message ?? e).slice(0, 200) }, 500);
  }
}
