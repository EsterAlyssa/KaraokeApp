// Funzione Vercel: POST /api/family — "Crea la tua famiglia" (2026-12-12).
// Una famiglia nuova sceglie nome, chiave di famiglia e componenti; il server crea il gruppo in
// karaoke/groups.json (con la sola impronta della chiave) e una cartella vuota per le sue canzoni.
// Poi il telefono salva la chiave e la sync fa il resto (come per una chiave scritta a mano).
//
// Corpo: { name, code, members: string[], invite? }  ->  { group }   (errori: { error } con 400/403/409/500)
//
// Variabili facoltative su Vercel:
//   INVITE_CODE  se c'è, serve anche questo "codice d'invito" (lo dà Ester) per creare una famiglia.
//   NOTIFY_URL   indirizzo di un argomento ntfy (es. https://ntfy.sh/<nome-segreto>): a ogni famiglia nuova
//                il server ci manda un messaggio, che arriva come notifica all'app ntfy sul telefono di Ester.
//                Nel messaggio: nome della famiglia e quanti sono. Mai la chiave.
import { FAMILY_GROUP_ID } from '../src/lib/group.js';
import type { Member } from '../src/lib/types.js';
import { GROUPS_PATH, hashCode, norm, publicGroup, readGroups, type StoredGroup } from './_groups.js';
import { StaleError, writeDoc } from './_store.js';

/** Notifica a Ester (ntfy): se non va, pazienza, la famiglia è creata lo stesso. */
async function notify(name: string, people: number) {
  const url = process.env.NOTIFY_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { Title: 'Karaoke: nuova famiglia', Tags: 'microphone' },
      body: `«${name}» ha creato la sua famiglia (${people} ${people === 1 ? 'persona' : 'persone'}).`,
    });
  } catch (e) {
    console.warn('[family] notifica non mandata', e);
  }
}

const MIN_CODE = 6;
const MAX_MEMBERS = 10;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

/** "Papà Gino" -> "papa-gino": lettere senza accenti, numeri e trattini. */
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);

const clean = (x: unknown, max: number) => (typeof x === 'string' ? x.normalize('NFC').trim().slice(0, max) : '');

function makeMembers(names: string[]): Member[] {
  const used = new Set<string>();
  return names.map((name, i) => {
    let id = slug(name) || `p${i + 1}`;
    if (id === 'insieme') id = `${id}-${i + 1}`; // parola usata dal formato vecchio delle canzoni
    for (let n = 2; used.has(id); n++) id = `${slug(name) || 'p'}-${n}`;
    used.add(id);
    return { id, name };
  });
}

export async function POST(request: Request) {
  let name: string, code: string, names: string[];
  try {
    const body = (await request.json()) as { name?: unknown; code?: unknown; members?: unknown; invite?: unknown };
    name = clean(body.name, 40);
    code = clean(body.code, 100);
    names = Array.isArray(body.members) ? body.members.map((m) => clean(m, 30)).filter(Boolean) : [];
    const invite = process.env.INVITE_CODE;
    if (invite && norm(clean(body.invite, 100)) !== norm(invite)) return json({ error: 'invite' }, 403);
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (!name) return json({ error: 'name' }, 400);
  if (norm(code).length < MIN_CODE) return json({ error: 'code_short' }, 400);
  if (!names.length || names.length > MAX_MEMBERS) return json({ error: 'members' }, 400);
  if (new Set(names.map(norm)).size !== names.length) return json({ error: 'members_twice' }, 400);
  const familyCode = process.env.FAMILY_CODE;
  if (familyCode && norm(familyCode) === norm(code)) return json({ error: 'code_taken' }, 409);

  try {
    const hash = await hashCode(code);
    for (let i = 0; i < 4; i++) {
      const { groups, etag } = await readGroups();
      if (groups.some((g) => g.codeHash === hash)) return json({ error: 'code_taken' }, 409);
      const base = slug(name) || 'famiglia';
      let id = `${base}-${Math.random().toString(36).slice(2, 6)}`;
      while (id === FAMILY_GROUP_ID || groups.some((g) => g.id === id)) id = `${base}-${Math.random().toString(36).slice(2, 6)}`;
      const group: StoredGroup = { id, name, codeHash: hash, members: makeMembers(names), createdAt: Date.now() };
      try {
        await writeDoc(GROUPS_PATH, { groups: [...groups, group] }, etag);
        console.warn(`[family] creato il gruppo "${id}" (${names.length} componenti)`);
        await notify(name, names.length);
        return json({ group: publicGroup(group) });
      } catch (e) {
        if (e instanceof StaleError) continue; // qualcuno ha scritto groups.json nel frattempo: rileggo
        throw e;
      }
    }
    return json({ error: 'busy' }, 500);
  } catch (e) {
    console.error('[family] errore', e);
    return json({ error: 'storage', detail: String((e as Error)?.message ?? e).slice(0, 200) }, 500);
  }
}
