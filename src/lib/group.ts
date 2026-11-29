// Gruppo di famiglia: chi ha la stessa chiave di famiglia vede le stesse canzoni (e tonalità).
// Ogni gruppo ha un id; canzoni e serata sono salvate separate per gruppo, così due persone
// che non fanno parte della stessa famiglia non si "rubano" le tonalità a vicenda.
// Usato sia dall'app sia dal server (api/sync.ts).
import type { Member } from './types';

/** Quello che il telefono sa del suo gruppo (la chiave resta a parte, in sync.ts). */
export interface GroupInfo {
  /** Id del gruppo, es. "famiglia". Solo lettere minuscole, numeri e trattini. */
  id: string;
  /** Nome da mostrare, es. "Famiglia". */
  name: string;
  /** Chi canta: i nomi nelle bolle della home. Per ora inseriti a mano sul server. */
  members: Member[];
}

export const isGroupId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x);

export function isMember(x: unknown): x is Member {
  const m = x as Member;
  return (
    !!m &&
    typeof m.id === 'string' &&
    m.id.length > 0 &&
    typeof m.name === 'string' &&
    (m.ini === undefined || typeof m.ini === 'string') &&
    (m.solo === undefined || typeof m.solo === 'string')
  );
}

export function isGroupInfo(x: unknown): x is GroupInfo {
  const g = x as GroupInfo;
  return !!g && isGroupId(g.id) && typeof g.name === 'string' && Array.isArray(g.members) && g.members.every(isMember);
}

/** Id del gruppo creato in automatico dalla variabile FAMILY_CODE (la famiglia di Ester). */
export const FAMILY_GROUP_ID = 'famiglia';
