// "Pesca" in serata: la serata in corso, i filtri (chi canta, atmosfera, tonalità originale) e il bottone
// che apre le schede. Si pesca solo in serata: senza serata in corso si arriva al foglio "Inizia serata".
import { TopBar } from '../components/Chip';
import { Icon } from '../components/Icon';
import { pool } from '../lib/draw';
import { plural } from '../lib/format';
import { sungCount, type LiveNight } from '../lib/night';
import { MOODS, memberIni, memberSolo, type Member, type MoodId, type PersonId, type Song } from '../lib/types';

const moodIcon = { allegra: 'sun', ballare: 'note', gruppo: 'group' } as const;

export function NightScreen(props: {
  songs: Song[];
  /** Componenti del gruppo di famiglia: i nomi nelle bolle. */
  members: Member[];
  /** Persone scelte in "Chi canta?". */
  people: PersonId[];
  onPeople: (p: PersonId[]) => void;
  moods: MoodId[];
  onMoods: (m: MoodId[]) => void;
  onlyOriginal: boolean;
  onOnlyOriginal: (v: boolean) => void;
  /** Serata in corso (null = chiusa nel frattempo, es. dall'altro telefono). */
  live: LiveNight | null;
  laterCount: number;
  onDraw: () => void;
  onTonight: () => void;
  onStartNight: () => void;
  onCloseNight: () => void;
  onBack: () => void;
}) {
  const { people, moods, onlyOriginal, members, live } = props;
  const n = pool(props.songs, { people, moods, serata: false, seen: [], onlyOriginal }).length;
  const filtered = moods.length > 0 || onlyOriginal;
  const what = n === 1 ? '1 sola canzone' : `${filtered ? '' : 'tutte le '}${n} canzoni`;
  const extra = `${moods.length ? ' con questo mood' : ''}${onlyOriginal ? ' in tonalità originale' : ''}`;
  const poolText =
    people.length === 0
      ? 'Scegli chi canta: anche più di una persona'
      : n === 0
        ? filtered
          ? 'Nessuna canzone con questa scelta'
          : 'Nessuna canzone per questa combinazione'
        : `Pesco tra ${what}${extra}`;
  // "Ester da sola", "Ester e Vale", "Ester, Mamma e Papà"
  const chosen = members.filter((p) => people.includes(p.id)); // nell'ordine dei bollini
  const who =
    chosen.length === 0
      ? ''
      : chosen.length === 1
        ? `${chosen[0].name} ${memberSolo(chosen[0])}`
        : `${chosen.slice(0, -1).map((p) => p.name).join(', ')} e ${chosen[chosen.length - 1].name}`;

  const toggleMood = (id: MoodId) =>
    props.onMoods(moods.includes(id) ? moods.filter((m) => m !== id) : [...moods, id]);

  if (!live) {
    return (
      <main className="screen screen--bar">
        <TopBar title="Serata" onBack={props.onBack} />
        <div className="centered">
          <h3 className="display display--sm">Nessuna serata in corso</h3>
          <p className="muted body">Si pesca solo durante una serata al karaoke.</p>
          <div className="stack stack--full">
            <button type="button" className="btn-primary" onClick={props.onStartNight}>
              <Icon name="mic" size={22} stroke={1.7} />
              Inizia serata
            </button>
            <button type="button" className="btn-glass" onClick={props.onBack}>
              Torna alla home
            </button>
          </div>
        </div>
      </main>
    );
  }

  const count = sungCount(live);
  const sub = [plural(count, 'cantata', 'cantate'), props.laterCount ? `${props.laterCount} per dopo` : '', live.dj && `DJ ${live.dj}`]
    .filter(Boolean)
    .join(' · ');

  return (
    <main className="screen screen--bar night-screen" data-page="serata">
      <TopBar
        title="Pesca"
        onBack={props.onBack}
        action={
          <button type="button" className="chip" onClick={props.onCloseNight}>
            Chiudi serata
          </button>
        }
      />
      <div className="home home--night">
        <button
          type="button"
          className="night-band night-band--live night-band__open"
          onClick={props.onTonight}
          aria-label={`Stasera: ${live.locale || 'serata karaoke'}, ${sub}. Apri la serata`}
        >
          <span className="night-band__icon">
            <Icon name="mic" size={22} />
          </span>
          <span className="night-band__text">
            <span className="night-band__title">{live.locale || 'Serata in corso'}</span>
            <span className="small">{sub}</span>
          </span>
          <span className="night-band__more">
            Stasera
            <Icon name="chevron" size={18} />
          </span>
        </button>

        <section className="stack">
          <div className="row-between">
            <h2 className="h2">Chi canta?</h2>
            {who && <span className="muted">{who}</span>}
          </div>
          <div className="singers" style={{ gridTemplateColumns: `repeat(${Math.max(members.length, 1)}, minmax(0, 1fr))` }}>
            {members.map((o) => {
              const sel = people.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  className="singer"
                  aria-pressed={sel}
                  onClick={() => props.onPeople(sel ? people.filter((p) => p !== o.id) : [...people, o.id])}
                >
                  <span className="singer__avatar">
                    {memberIni(o)}
                    {sel && (
                      <span className="singer__check">
                        <Icon name="check" size={16} stroke={2.4} />
                      </span>
                    )}
                  </span>
                  <span className="singer__name">{o.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="stack">
          <div className="row-between">
            <h2 className="h2">Che atmosfera?</h2>
            <span className="muted">facoltativo</span>
          </div>
          <div className="grid3 grid3--tight">
            {MOODS.map((m) => {
              const sel = moods.includes(m.id);
              return (
                <button key={m.id} type="button" className="mood" aria-pressed={sel} onClick={() => toggleMood(m.id)}>
                  <Icon name={moodIcon[m.id]} size={30} stroke={1.5} />
                  {m.name}
                  {sel && (
                    <span className="mood__check">
                      <Icon name="check" size={18} stroke={2.4} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="toggle-row"
            role="switch"
            aria-checked={onlyOriginal}
            onClick={() => props.onOnlyOriginal(!onlyOriginal)}
          >
            <span className="toggle-row__text">
              <span className="toggle-row__title">Solo tonalità originale</span>
              <span className="muted small">Per i karaoke dove non si può cambiare tonalità</span>
            </span>
            <span className="switch" aria-hidden="true">
              <span className="switch__knob" />
            </span>
          </button>
          <p className="muted body">{poolText}</p>
        </section>

        <div className="home__actions">
          <button type="button" className="btn-primary btn-hero" onClick={props.onDraw} disabled={n === 0}>
            <Icon name="dice" size={38} stroke={1.5} />
            Pesca
          </button>
        </div>
      </div>
    </main>
  );
}
