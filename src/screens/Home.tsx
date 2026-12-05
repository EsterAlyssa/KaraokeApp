import { Icon } from '../components/Icon';
import { pool } from '../lib/draw';
import { plural } from '../lib/format';
import type { LiveNight } from '../lib/night';
import type { Theme } from '../lib/storage';
import { statusText, type SyncStatus } from '../lib/sync';
import { MOODS, memberIni, memberSolo, type Member, type MoodId, type PersonId, type Song } from '../lib/types';

const moodIcon = { allegra: 'sun', ballare: 'note', gruppo: 'group' } as const;

export function Home(props: {
  theme: Theme;
  onToggleTheme: () => void;
  syncStatus: SyncStatus;
  onSync: () => void;
  songs: Song[];
  /** C'è una chiave di famiglia valida? Senza, nessuna canzone. */
  hasGroup: boolean;
  /** Componenti del gruppo di famiglia: i nomi nelle bolle. */
  members: Member[];
  /** Persone scelte in "Chi canta?". */
  people: PersonId[];
  onPeople: (p: PersonId[]) => void;
  moods: MoodId[];
  onMoods: (m: MoodId[]) => void;
  onlyOriginal: boolean;
  onOnlyOriginal: (v: boolean) => void;
  onDraw: () => void;
  onList: () => void;
  onAdd: () => void;
  /** Chi sono io su questo telefono (per l'iniziale sul bottone del profilo). */
  me: Member | null;
  onProfile: () => void;
  /** Serata al locale in corso. */
  live: LiveNight | null;
  laterCount: number;
  onStartNight: () => void;
  onCloseNight: () => void;
  onTonight: () => void;
  /** Gestori dello swipe verso destra (apre il profilo). */
  swipe?: React.HTMLAttributes<HTMLElement>;
}) {
  const { theme, people, moods, onlyOriginal, members, hasGroup } = props;
  const night = theme === 'night';
  const n = pool(props.songs, { people, moods, serata: false, seen: [], onlyOriginal }).length;
  const filtered = moods.length > 0 || onlyOriginal;
  const what = n === 1 ? '1 sola canzone' : `${filtered ? '' : 'tutte le '}${n} canzoni`;
  const extra = `${moods.length ? ' con questo mood' : ''}${onlyOriginal ? ' in tonalità originale' : ''}`;
  const poolText = !hasGroup
    ? 'Per vedere le canzoni serve la chiave di famiglia'
    : people.length === 0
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

  return (
    <main className="screen home" {...props.swipe}>
      <div className="home__head">
        <button type="button" className="round round--lg glass me-btn" aria-label="Apri il profilo" onClick={props.onProfile}>
          <span className="avatar avatar--sm">{props.me ? memberIni(props.me) : <Icon name="user" size={20} />}</span>
        </button>
        <div className="home__titles">
          <span className="eyebrow">Stasera si canta</span>
          <h1 className="display">
            Karaoke <em>di casa</em>
          </h1>
        </div>
        <button
          type="button"
          className="round round--lg glass sync-btn"
          aria-label={`Sincronizzazione: ${statusText[props.syncStatus]}`}
          onClick={props.onSync}
        >
          <Icon name="cloud" stroke={1.5} />
          <span className={`sync-dot sync-dot--badge sync-status--${props.syncStatus}`} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="round round--lg glass"
          aria-label={night ? 'Passa al tema giorno' : 'Passa al tema notte'}
          onClick={props.onToggleTheme}
        >
          <Icon name={night ? 'sun' : 'moon'} stroke={1.5} />
        </button>
      </div>

      {hasGroup && <NightBand {...props} />}

      <section className="stack">
        <div className="row-between">
          <h2 className="h2">Chi canta?</h2>
          {who && <span className="muted">{who}</span>}
        </div>
        {!hasGroup && (
          <button type="button" className="btn-glass" onClick={props.onSync}>
            <Icon name="cloud" stroke={1.5} />
            Inserisci la chiave di famiglia
          </button>
        )}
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
        <div className="grid2">
          <button type="button" className="btn-glass" onClick={props.onList} disabled={!hasGroup}>
            <Icon name="list" stroke={1.5} />
            Lista
          </button>
          <button type="button" className="btn-glass" onClick={props.onAdd} disabled={!hasGroup}>
            <Icon name="plus" stroke={1.5} />
            Aggiungi
          </button>
        </div>
      </div>
    </main>
  );
}

/** Fascia della serata: "Inizia serata" oppure la serata in corso. */
function NightBand(props: {
  live: LiveNight | null;
  laterCount: number;
  onStartNight: () => void;
  onCloseNight: () => void;
  onTonight: () => void;
}) {
  const { live } = props;
  if (!live) {
    return (
      <button type="button" className="night-band night-band--start" onClick={props.onStartNight}>
        <span className="night-band__icon">
          <Icon name="mic" size={22} />
        </span>
        <span className="night-band__text">
          <span className="night-band__title">Inizia serata</span>
          <span className="muted small">Locale, paese e DJ</span>
        </span>
        <Icon name="chevron" size={20} />
      </button>
    );
  }
  const count = Object.keys(live.sung).length;
  const sub = [plural(count, 'cantata', 'cantate'), props.laterCount ? `${props.laterCount} per dopo` : '', live.dj && `DJ ${live.dj}`]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="night-band night-band--live">
      <button type="button" className="night-band__open" onClick={props.onTonight} aria-label={`Serata in corso: ${live.locale || 'serata karaoke'}, ${sub}`}>
        <span className="night-band__icon">
          <Icon name="mic" size={22} />
        </span>
        <span className="night-band__text">
          <span className="night-band__title">{live.locale || 'Serata in corso'}</span>
          <span className="small">{sub}</span>
        </span>
      </button>
      <button type="button" className="night-band__close" onClick={props.onCloseNight}>
        Chiudi
      </button>
    </div>
  );
}
