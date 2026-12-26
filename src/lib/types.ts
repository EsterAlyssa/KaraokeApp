/**
 * Le persone che cantano: id di un membro del gruppo di famiglia (vedi src/lib/group.ts).
 * Per la famiglia di Ester: 'ester' | 'mamma' | 'papa' | 'vale'.
 */
export type PersonId = string;

/**
 * Formato vecchio di "chi canta" (fino al 2026-11-27): una voce per persona o coppia.
 * Si continua a scriverlo accanto a `people`/`solo` (vedi `legacySingers` in people.ts) così
 * le versioni vecchie dell'app sui telefoni non ancora aggiornati non si rompono con la sync.
 */
export type LegacySingerId = 'ester' | 'mamma' | 'papa' | 'insieme' | 'vale' | 'ester_papa' | 'papa_mamma';
export type MoodId = 'allegra' | 'ballare' | 'gruppo';

export interface Song {
  id: string;
  title: string;
  artist: string;
  /** Tonalità in semitoni rispetto all'originale (0 = originale). */
  key: number;
  /** Chi la canta (una o più persone). */
  people: PersonId[];
  /** Chi tra loro la canta anche da solo/a. Le altre persone la cantano solo in compagnia. */
  solo: PersonId[];
  /** Formato vecchio, derivato da people/solo: non usarlo nel codice nuovo. */
  singers: LegacySingerId[];
  moods: MoodId[];
  /** Data dell'ultima volta cantata (YYYY-MM-DD), null = mai cantata. */
  lastSung: string | null;
  /** Gradimento: +1 quando si canta, −1 quando si scarta. */
  score: number;
  /** Quando è stata modificata l'ultima volta (ms). Serve alla sync: vince la più recente. 0 = mai toccata. */
  updatedAt?: number;
  /**
   * Eliminata (ms): resta salvata come "lapide", così la sync e il seed non la fanno ricomparire.
   * Non si mostra da nessuna parte (App.tsx passa alle schermate solo le canzoni senza `removed`).
   */
  removed?: number;
}

/** Un componente del gruppo di famiglia (i nomi nelle bolle della home). */
export interface Member {
  id: PersonId;
  name: string;
  /** Iniziale nella bolla (se manca: la prima lettera del nome). */
  ini?: string;
  /** "da sola" / "da solo" (se manca: "da solo/a"). */
  solo?: string;
}

/**
 * I 4 componenti della famiglia di Ester: con questi il server crea il gruppo "famiglia" la prima volta
 * (poi i nomi veri si leggono dal gruppo salvato sul server). Servono anche per convertire il formato vecchio.
 */
export const PEOPLE: Required<Member>[] = [
  { id: 'ester', name: 'Ester', ini: 'E', solo: 'da sola' },
  { id: 'mamma', name: 'Mamma', ini: 'M', solo: 'da sola' },
  { id: 'papa', name: 'Papà', ini: 'P', solo: 'da solo' },
  { id: 'vale', name: 'Vale', ini: 'V', solo: 'da solo' },
];

/** Componenti del gruppo attuale: li imposta l'app quando conosce il gruppo (setMembers). */
let current: Member[] = PEOPLE;
export const setMembers = (m: Member[]) => {
  current = m;
};
export const getMembers = () => current;

export const memberIni = (m: Member) => m.ini || m.name.trim().charAt(0).toUpperCase() || '?';
export const memberSolo = (m: Member) => m.solo || 'da solo/a';

export const personName = (id: PersonId) =>
  current.find((p) => p.id === id)?.name ?? PEOPLE.find((p) => p.id === id)?.name ?? id;

export const MOODS: { id: MoodId; name: string }[] = [
  { id: 'allegra', name: 'Allegra' },
  { id: 'ballare', name: 'Da ballare' },
  { id: 'gruppo', name: 'Di gruppo' },
];
