import { useRef, useState } from 'react';
import { Chip, TopBar } from '../components/Chip';
import { Icon } from '../components/Icon';
import { findDuplicate } from '../lib/duplicates';
import { daysSince, keyText, relDays } from '../lib/format';
import { withPeople } from '../lib/people';
import { MOODS, type Member, type MoodId, type PersonId, type Song } from '../lib/types';

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

/** Modulo per una canzone: nuova (senza `initial`) o da modificare (con `initial`). */
export function AddSong({
  initial,
  songs,
  members,
  defaultPeople,
  onBack,
  onSave,
  onOpenExisting,
  onDelete,
}: {
  initial?: Song;
  /** Le canzoni già in lista (controllo dei doppioni). */
  songs: Song[];
  /** Componenti del gruppo di famiglia. */
  members: Member[];
  /** Per una canzone nuova: le persone scelte in home. */
  defaultPeople: PersonId[];
  onBack: () => void;
  onSave: (s: Song) => void;
  /** Apre la canzone già in lista, dall'avviso del doppione. */
  onOpenExisting: (id: string) => void;
  /** Elimina la canzone per tutti (solo in modifica e solo per chi può). */
  onDelete?: () => void;
}) {
  const editing = !!initial;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [artist, setArtist] = useState(initial?.artist ?? '');
  const [key, setKey] = useState(initial?.key ?? 0);
  const startPeople = initial?.people ?? (defaultPeople.length ? defaultPeople : members.slice(0, 1).map((m) => m.id));
  const [people, setPeople] = useState<PersonId[]>(startPeople);
  // Canzone nuova di una persona sola: la canta da sola. Di più persone: di base solo insieme.
  const [solo, setSolo] = useState<PersonId[]>(initial?.solo ?? (startPeople.length === 1 ? startPeople : []));
  const [moods, setMoods] = useState<MoodId[]>(initial?.moods ?? []);
  const [lastSung, setLastSung] = useState<string | null>(initial?.lastSung ?? null);
  const [err, setErr] = useState(false);
  const [peopleErr, setPeopleErr] = useState(false);

  const [askDelete, setAskDelete] = useState(false);
  /** Doppione possibile che si è detto essere un'altra canzone. */
  const [notDup, setNotDup] = useState<string | null>(null);
  const dupRef = useRef<HTMLDivElement>(null);

  // In modifica il controllo serve solo se titolo o artista sono cambiati.
  const renamed = !initial || title.trim() !== initial.title || artist.trim() !== initial.artist;
  const found = renamed ? findDuplicate(songs, title, artist, initial?.id) : null;
  const dup = found && !found.sure && found.song.id === notDup ? null : found;

  const togglePerson = (p: PersonId) => {
    const next = toggle(people, p);
    setPeople(next);
    setPeopleErr(false);
    // Con una persona sola la canzone è per forza "da sola"; togliendo una persona si toglie anche dai solisti.
    setSolo(next.length === 1 ? next : solo.filter((x) => next.includes(x)));
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) setErr(true);
    if (people.length === 0) setPeopleErr(true);
    if (!title.trim() || people.length === 0) return;
    if (dup) {
      // Già in lista (o forse): non salvo, porto in vista l'avviso con le scelte.
      // Scorre solo il modulo: scrollIntoView sposterebbe tutta l'app, tagliando la barra in alto.
      const box = dupRef.current;
      const form = box?.closest('form');
      if (box && form) form.scrollTop += box.getBoundingClientRect().top - form.getBoundingClientRect().top - 120;
      dupRef.current?.focus({ preventScroll: true });
      return;
    }
    onSave(
      withPeople(
        {
          id: initial?.id ?? crypto.randomUUID(),
          title: title.trim(),
          artist: artist.trim(),
          key,
          moods,
          lastSung,
          score: initial?.score ?? 0,
        },
        people,
        people.length === 1 ? people : solo,
      ),
    );
  };

  return (
    <main className="screen screen--bar" data-page="song">
      <TopBar title={editing ? 'Modifica canzone' : 'Nuova canzone'} onBack={onBack} />
      <form className="form" onSubmit={save} noValidate>
        <label className="field">
          Titolo
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setErr(false);
            }}
            placeholder="es. Azzurro"
            aria-invalid={err}
            aria-describedby={err ? 'title-err' : undefined}
          />
        </label>
        {err && (
          <p id="title-err" className="error">
            Scrivi almeno il titolo
          </p>
        )}
        <label className="field">
          Artista
          <input type="text" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="es. Adriano Celentano" />
        </label>
        {dup && (
          <div className="dup" ref={dupRef} tabIndex={-1} role="status">
            <p className="body">
              <strong>{dup.sure ? 'C’è già in lista' : 'Forse c’è già in lista'}</strong>
              <br />«{dup.song.title}»{dup.song.artist ? ` · ${dup.song.artist}` : ''} · {keyText(dup.song.key)}
            </p>
            <div className="dup__actions">
              <button type="button" className="sung__btn sung__btn--primary" onClick={() => onOpenExisting(dup.song.id)}>
                Apri quella
              </button>
              {!dup.sure && (
                <button type="button" className="sung__btn" onClick={() => setNotDup(dup.song.id)}>
                  È un’altra canzone
                </button>
              )}
            </div>
          </div>
        )}

        <div className="field">
          <span>Tonalità</span>
          <div className="stepper">
            <button type="button" className="glass" aria-label="Abbassa di un semitono" onClick={() => setKey(Math.max(-12, key - 1))}>
              <Icon name="minus" size={22} stroke={1.7} />
            </button>
            <span className="stepper__value" aria-live="polite">
              {keyText(key)}
            </span>
            <button type="button" className="glass" aria-label="Alza di un semitono" onClick={() => setKey(Math.min(12, key + 1))}>
              <Icon name="plus" size={22} stroke={1.7} />
            </button>
          </div>
        </div>

        <div className="field">
          <span id="who-label">Chi la canta</span>
          <div className="chips" role="group" aria-labelledby="who-label">
            {members.map((o) => (
              <Chip key={o.id} big selected={people.includes(o.id)} onClick={() => togglePerson(o.id)}>
                {o.name}
              </Chip>
            ))}
          </div>
          {peopleErr && <p className="error error--inline">Scegli almeno una persona</p>}
        </div>

        {people.length > 1 && (
          <div className="field">
            <span id="solo-label">
              Chi la canta anche da solo/a?{' '}
              <span className="muted optional">nessuno = solo insieme</span>
            </span>
            <div className="chips" role="group" aria-labelledby="solo-label">
              {members.filter((o) => people.includes(o.id)).map((o) => (
                <Chip key={o.id} big selected={solo.includes(o.id)} onClick={() => setSolo(toggle(solo, o.id))}>
                  {o.name}
                </Chip>
              ))}
            </div>
            <p className="muted small hint">
              {solo.length === 0
                ? 'Esce solo quando scegli tutte queste persone insieme.'
                : `Esce anche quando scegli solo ${solo.map((p) => members.find((x) => x.id === p)?.name ?? p).join(' o ')}.`}
            </p>
          </div>
        )}

        <div className="field">
          <span>
            Mood <span className="muted optional">facoltativo</span>
          </span>
          <div className="chips">
            {MOODS.map((o) => (
              <Chip key={o.id} big selected={moods.includes(o.id)} onClick={() => setMoods(toggle(moods, o.id))}>
                {o.name}
              </Chip>
            ))}
          </div>
        </div>

        {editing && (
          <div className="field">
            <span>Ultima volta cantata</span>
            <div className="last-row">
              <span className="muted body">{relDays(daysSince(lastSung))}</span>
              {lastSung && (
                <button type="button" className="chip" onClick={() => setLastSung(null)}>
                  Segna come mai cantata
                </button>
              )}
            </div>
          </div>
        )}

        <button type="submit" className="btn-primary">
          {editing ? 'Salva modifiche' : 'Salva canzone'}
        </button>
        {onDelete &&
          (askDelete ? (
            <div className="delete-ask" role="group" aria-label="Eliminare la canzone?">
              <span className="body">Eliminarla dalla lista, per tutti?</span>
              <button type="button" className="sung__btn" onClick={() => setAskDelete(false)}>
                No
              </button>
              <button type="button" className="sung__btn sung__btn--danger" onClick={onDelete}>
                Elimina
              </button>
            </div>
          ) : (
            <button type="button" className="btn-glass btn-glass--sm btn-danger" onClick={() => setAskDelete(true)}>
              <Icon name="close" size={22} />
              Elimina la canzone
            </button>
          ))}
      </form>
    </main>
  );
}
