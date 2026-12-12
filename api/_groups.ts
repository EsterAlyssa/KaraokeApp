// I gruppi di famiglia sul server (karaoke/groups.json): usato da api/sync.ts e api/family.ts.
import { isGroupId, isMember, type GroupInfo } from '../src/lib/group.js';
import { readDoc } from './_store.js';

export const GROUPS_PATH = 'karaoke/groups.json';

export interface StoredGroup extends GroupInfo {
  /** Impronta SHA-256 della chiave normalizzata: la chiave non si salva mai in chiaro. */
  codeHash: string;
  /** Cartella con canzoni e serata del gruppo. Di base karaoke/groups/<id>. */
  folder?: string;
  /** Quando è stato creato da "Crea la tua famiglia" (ms). */
  createdAt?: number;
}
export interface GroupsDoc {
  groups: StoredGroup[];
}

export const folderOf = (g: StoredGroup) => g.folder || `karaoke/groups/${g.id}`;
export const publicGroup = (g: StoredGroup): GroupInfo => ({ id: g.id, name: g.name, members: g.members });

/** Confronto tollerante: spazi ai lati, maiuscole e accenti scritti in modi diversi non contano. */
export const norm = (s: string) => s.normalize('NFC').trim().toLowerCase();

export async function hashCode(code: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(code)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const validGroup = (g: StoredGroup) =>
  !!g && isGroupId(g.id) && typeof g.codeHash === 'string' && Array.isArray(g.members) && g.members.every(isMember);

/** Legge groups.json (solo i gruppi validi) con il suo etag. */
export async function readGroups(): Promise<{ groups: StoredGroup[]; etag: string | null }> {
  const { value, etag } = await readDoc<GroupsDoc>(GROUPS_PATH);
  const groups = (Array.isArray(value?.groups) ? value.groups : []).filter((g) => {
    if (validGroup(g)) return true;
    console.error('[groups] gruppo non valido in groups.json', JSON.stringify(g).slice(0, 200));
    return false;
  });
  return { groups, etag };
}
