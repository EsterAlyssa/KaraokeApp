// Dove il server salva i documenti JSON (gruppi, canzoni + serata di ogni gruppo).
// File con "_" davanti: Vercel non lo pubblica come funzione, lo usano api/sync.ts e api/family.ts.
//
// Due magazzini:
//   - Upstash Redis (dal 2026-12-12, gratuito: ~500.000 operazioni al mese). Si usa se ci sono le variabili
//     KV_REST_API_URL + KV_REST_API_TOKEN (create da Vercel collegando Upstash dal Marketplace) oppure
//     UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.
//   - Vercel Blob (quello di prima: 2.000 scritture al mese gratis). Si usa se Upstash non è collegato.
// Passaggio senza perdite: con Upstash collegato, un documento che in Redis non c'è ancora si legge dal Blob
// (se c'è ancora BLOB_READ_WRITE_TOKEN) e alla prima scrittura finisce in Redis.
//
// Ogni documento ha un "etag" (versione): writeDoc con l'etag letto fallisce con StaleError se nel frattempo
// qualcun altro ha scritto, così chi chiama rilegge e riunisce. etag null = scrivi comunque.
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

export class StaleError extends Error {}

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const useRedis = !!(REDIS_URL && REDIS_TOKEN);
const hasBlob = !!process.env.BLOB_READ_WRITE_TOKEN;

export const storeName = useRedis ? 'upstash' : 'blob';

// ---- Upstash Redis (API REST: un comando = una richiesta POST con il comando in JSON) ----

async function redis<T>(command: (string | number)[]): Promise<T> {
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const body = (await r.json().catch(() => ({}))) as { result?: T; error?: string };
  if (!r.ok || body.error) throw new Error(`upstash ${r.status} ${body.error ?? ''}`.trim());
  return body.result as T;
}

/** Scrive solo se la versione è ancora quella letta ('*' = comunque). Torna la versione nuova, o -1. */
const CAS = `
local v = redis.call('GET', KEYS[2]) or '0'
if ARGV[1] ~= '*' and v ~= ARGV[1] then return -1 end
redis.call('SET', KEYS[1], ARGV[2])
return redis.call('INCR', KEYS[2])
`;

// ---- Vercel Blob ----

async function blobRead<T>(path: string): Promise<{ value: T | null; etag: string | null }> {
  const r = await get(path, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return { value: null, etag: null };
  return { value: JSON.parse(await new Response(r.stream).text()) as T, etag: r.blob.etag };
}

// ---- Uguale per tutti e due ----

export async function readDoc<T>(path: string): Promise<{ value: T | null; etag: string | null }> {
  if (!useRedis) return blobRead<T>(path);
  const [raw, ver] = await redis<(string | null)[]>(['MGET', path, `${path}:v`]);
  if (raw != null) return { value: JSON.parse(raw) as T, etag: ver ?? '0' };
  // Non ancora in Redis: lo prendo dal Blob di prima (se c'è). etag null: la prima scrittura lo copia in Redis.
  if (hasBlob) {
    const old = await blobRead<T>(path);
    if (old.value != null) console.warn(`[store] ${path}: letto dal Blob, passa a Upstash alla prima scrittura`);
    return { value: old.value, etag: null };
  }
  return { value: null, etag: null };
}

export async function writeDoc(path: string, value: unknown, etag: string | null): Promise<void> {
  const body = JSON.stringify(value);
  if (useRedis) {
    const v = await redis<number>(['EVAL', CAS, 2, path, `${path}:v`, etag ?? '*', body]);
    if (v === -1) throw new StaleError(path);
    return;
  }
  try {
    await put(path, body, {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      ...(etag ? { ifMatch: etag } : {}),
    });
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) throw new StaleError(path);
    throw e;
  }
}
