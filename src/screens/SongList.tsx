import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Chip, TopBar } from '../components/Chip';
import { Icon } from '../components/Icon';
import { daysSince, keyText, moodText, relDays } from '../lib/format';
import { singsFor, whoText } from '../lib/people';
import { MOODS, type Member, type MoodId, type PersonId, type Song } from '../lib/types';

type Sort = 'old' | 'recent' | 'az';

/** Come era la lista (ricerca, filtri, ordine, scorrimento): si ritrova dopo Modifica/Aggiungi. */
export type ListView = {
  query: string;
  sort: Sort;
  open: boolean;
  fPeople: PersonId[];
  fMoods: MoodId[];
  fNever: boolean;
  scrollTop: number;
};
const SORTS: [Sort, string][] = [
  ['old', 'Da più tempo'],
  ['recent', 'Recenti'],
  ['az', 'A–Z'],
];

export function SongList({
  songs,
  members,
  onBack,
  onAdd,
  onEdit,
  saved,
  focusId,
  later,
  onLater,
  starHint,
}: {
  songs: Song[];
  /** Componenti del gruppo di famiglia (filtro "Chi canta"). */
  members: Member[];
  onBack: () => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  /** Dove ricordare come era la lista quando si esce (null = lista da capo). */
  saved: MutableRefObject<ListView | null>;
  /** Canzone appena modificata o aggiunta: se non si vede, la lista ci scorre sopra. */
  focusId?: string | null;
  /** Canzoni con la stella: per dopo (serata in corso) o per la prossima serata (null = niente stelle). */
  later: string[] | null;
  onLater: (id: string) => void;
  /** Cosa fa la stella, scritto sopra la lista. */
  starHint: string;
}) {
  const v = saved.current;
  const [query, setQuery] = useState(v?.query ?? '');
  const [sort, setSort] = useState<Sort>(v?.sort ?? 'old');
  const [open, setOpen] = useState(v?.open ?? false);
  const [fPeople, setFPeople] = useState<PersonId[]>(v?.fPeople ?? []);
  const [fMoods, setFMoods] = useState<MoodId[]>(v?.fMoods ?? []);
  const [fNever, setFNever] = useState(v?.fNever ?? false);
  const listRef = useRef<HTMLDivElement>(null);
  const scrollTop = useRef(v?.scrollTop ?? 0);

  // Salvo lo stato a ogni cambio (lo scorrimento lo segue onScroll).
  useEffect(() => {
    saved.current = { query, sort, open, fPeople, fMoods, fNever, scrollTop: scrollTop.current };
  }, [saved, query, sort, open, fPeople, fMoods, fNever]);

  // All'apertura: torno dov'ero; se la canzone toccata non si vede (es. l'ordine è cambiato), ci vado.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = scrollTop.current;
    const card = focusId ? el.querySelector<HTMLElement>(`[data-id="${CSS.escape(focusId)}"]`) : null;
    if (card) {
      const box = el.getBoundingClientRect();
      const r = card.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) card.scrollIntoView({ block: 'center' });
      card.focus({ preventScroll: true });
    }
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const age = (s: Song) => daysSince(s.lastSung) ?? 9999;
    const L = songs.filter(
      (s) =>
        (!q || `${s.title} ${s.artist}`.toLowerCase().includes(q)) &&
        (fPeople.length === 0 || singsFor(s, fPeople)) &&
        (fMoods.length === 0 || fMoods.some((m) => s.moods.includes(m))) &&
        (!fNever || s.lastSung == null),
    );
    if (sort === 'old') return L.sort((a, b) => age(b) - age(a) || a.title.localeCompare(b.title, 'it'));
    if (sort === 'recent') return L.sort((a, b) => (daysSince(a.lastSung) ?? 1e5) - (daysSince(b.lastSung) ?? 1e5));
    return L.sort((a, b) => a.title.localeCompare(b.title, 'it'));
  }, [songs, query, sort, fPeople, fMoods, fNever]);

  const nF = fMoods.length + (fNever ? 1 : 0);
  const chosen = members.filter((m) => fPeople.includes(m.id)).map((m) => m.name);
  const whoHint =
    chosen.length === 0
      ? ''
      : chosen.length === 1
        ? `Le canzoni che ${chosen[0]} canta anche da sola/o`
        : `Le canzoni con ${chosen.slice(0, -1).join(', ')} e ${chosen[chosen.length - 1]} insieme`;

  return (
    <main className="screen screen--bar" data-page="list">
      <TopBar
        title="Le canzoni"
        onBack={onBack}
        action={
          <button type="button" className="round round--primary has-word" aria-label="Aggiungi canzone" onClick={onAdd}>
            <Icon name="plus" size={22} stroke={1.7} />
            <span className="simple-only" aria-hidden="true">
              Aggiungi
            </span>
          </button>
        }
      />

      <div className="list-tools">
        <label className="search">
          <span className="sr-only">Cerca titolo o artista</span>
          <Icon name="search" size={22} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca titolo o artista"
          />
        </label>
        {members.length > 0 && (
          <div className="list-who" role="group" aria-label="Chi canta (come nella pesca)">
            {members.map((o) => (
              <Chip
                key={o.id}
                selected={fPeople.includes(o.id)}
                onClick={() => setFPeople(fPeople.includes(o.id) ? fPeople.filter((x) => x !== o.id) : [...fPeople, o.id])}
              >
                {o.name}
              </Chip>
            ))}
          </div>
        )}
        {whoHint && <p className="muted small list-hint">{whoHint}</p>}
        <div className="list-sort">
          <label className="chip sort-pick">
            <span className="sr-only">Ordina</span>
            <Icon name="list" size={18} />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              {SORTS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={16} />
          </label>
          <button
            type="button"
            className="chip"
            aria-pressed={open || nF > 0}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Icon name="filter" size={18} />
            {nF ? `Filtri (${nF})` : 'Filtri'}
          </button>
        </div>
        {open && (
          <div className="filters">
            <span className="label">Mood</span>
            <div className="chips">
              {MOODS.map((o) => (
                <Chip
                  key={o.id}
                  selected={fMoods.includes(o.id)}
                  onClick={() => setFMoods(fMoods.includes(o.id) ? fMoods.filter((m) => m !== o.id) : [...fMoods, o.id])}
                >
                  {o.name}
                </Chip>
              ))}
              <Chip selected={fNever} onClick={() => setFNever(!fNever)}>
                Mai cantate
              </Chip>
            </div>
          </div>
        )}
      </div>

      <div
        className="list"
        ref={listRef}
        onScroll={(e) => {
          scrollTop.current = e.currentTarget.scrollTop;
          if (saved.current) saved.current.scrollTop = scrollTop.current;
        }}
      >
        {later && (
          <p className="muted small">
            <Icon name="star" size={15} /> {starHint}
          </p>
        )}
        <p className="muted small">
          {list.length === songs.length ? `${songs.length} canzoni` : `${list.length} di ${songs.length} canzoni`}
        </p>
        {list.map((s) => {
          const d = daysSince(s.lastSung);
          const isLater = !!later?.includes(s.id);
          return (
            <div key={s.id} className={`song-wrap${later ? ' song-wrap--star' : ''}`}>
              <button
                data-id={s.id}
                type="button"
                className="song glass"
                aria-label={`Modifica ${s.title}${s.artist ? `, ${s.artist}` : ''}`}
                onClick={() => onEdit(s.id)}
              >
                <div className="song__top">
                  <div className="song__titles">
                    <span className="song__title">{s.title}</span>
                    {s.artist && <span className="muted song__artist">{s.artist}</span>}
                  </div>
                  <span className="key-pill" aria-label={`Tonalità ${keyText(s.key)}`}>
                    {keyText(s.key)}
                  </span>
                </div>
                <div className="song__meta">
                  <span className={`song__last${d == null ? ' song__last--never' : ''}`}>
                    <Icon name="clock" size={16} />
                    {relDays(d)}
                  </span>
                  <span>{whoText(s)}</span>
                  {s.moods.length > 0 && <span className="tag">{moodText(s)}</span>}
                </div>
              </button>
              {later && (
                <button
                  type="button"
                  className="song__star has-word-below"
                  aria-pressed={isLater}
                  aria-label={`${isLater ? 'Togli da' : 'Metti tra'} quelle per dopo: ${s.title}`}
                  onClick={() => onLater(s.id)}
                >
                  <Icon name="star" size={24} filled={isLater} stroke={1.6} />
                  <span className="simple-only" aria-hidden="true">
                    {isLater ? 'Scelta' : 'Scegli'}
                  </span>
                </button>
              )}
            </div>
          );
        })}
        {list.length === 0 && <p className="muted center body">Nessuna canzone con questi filtri.</p>}
      </div>
    </main>
  );
}
