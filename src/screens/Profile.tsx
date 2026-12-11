// Profilo (entra da sinistra), dettaglio di una serata (entra da destra) e i fogli Inizia/Chiudi serata.
import { useRef, useState } from 'react';
import { Chip, TopBar } from '../components/Chip';
import { Icon } from '../components/Icon';
import { HelpButton } from '../components/Tour';
import { hm, joinNames, keyText, nightBadge, nightTitle, plural } from '../lib/format';
import type { GroupInfo } from '../lib/group';
import type { Theme } from '../lib/storage';
import { statusText, type SyncStatus } from '../lib/sync';
import { sungCount, sungList, type LiveNight, type NightInfo, type PastNight } from '../lib/night';
import { memberIni, personName, type Member, type PersonId, type Song } from '../lib/types';

/** Chi ha cantato in una serata, nell'ordine dei componenti del gruppo. */
function singersOf(n: NightInfo, members: Member[]): string {
  const ids = new Set<PersonId>(sungList(n).flatMap((e) => e.who));
  const known = members.filter((m) => ids.has(m.id)).map((m) => m.name);
  const other = [...ids].filter((id) => !members.some((m) => m.id === id)).map(personName);
  return joinNames([...known, ...other]);
}

const whoSang = (who: PersonId[], members: Member[]) =>
  members.length > 2 && members.every((m) => who.includes(m.id)) ? 'Tutti' : joinNames(who.map(personName));

export function Profile(props: {
  group: GroupInfo | null;
  members: Member[];
  me: string | null;
  onMe: (id: string | null) => void;
  live: LiveNight | null;
  history: PastNight[];
  onOpen: (id: string) => void;
  onBack: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  syncStatus: SyncStatus;
  /** Apre "Chiave di famiglia" (chiave, gruppo, stato della sincronizzazione). */
  onSync: () => void;
  /** Versione semplice: stesse funzioni, grafica più grande e con parole al posto delle icone. */
  simple: boolean;
  onSimple: (v: boolean) => void;
  /** Fa ripartire la guida in tutte le pagine (come la prima volta). */
  onResetTour: () => void;
}) {
  const { members, me, history, live } = props;
  const meMember = members.find((m) => m.id === me) ?? null;
  const all: NightInfo[] = live ? [live, ...history] : history;
  // Contatori: serata in corso compresa.
  const mySung = all.reduce(
    (a, n) => a + sungList(n).filter((e) => !meMember || e.who.includes(meMember.id)).length,
    0,
  );
  const byLocale = new Map<string, number>();
  for (const n of all) if (n.locale) byLocale.set(n.locale, (byLocale.get(n.locale) ?? 0) + 1);
  const fav = [...byLocale.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

  return (
    <main className="screen screen--bar" data-page="profile">
      <TopBar title="Profilo" onBack={props.onBack} />
      <div className="scroll profile">
        <div className="profile__me">
          <span className="avatar avatar--xl">{meMember ? memberIni(meMember) : <Icon name="user" size={36} />}</span>
          <div className="profile__me-text">
            <span className="profile__name">{meMember ? meMember.name : 'Chi sei?'}</span>
            <span className="muted">
              {props.group
                ? `Gruppo «${props.group.name}» · ${plural(members.length, 'persona', 'persone')}`
                : 'Nessun gruppo: inserisci la chiave di famiglia'}
            </span>
          </div>
        </div>

        <section className="stack stack--tight">
          <h3 className="h3">Impostazioni</h3>
          <div className="settings glass">
            <button type="button" className="setting" onClick={props.onSync}>
              <span className="setting__icon">
                <Icon name="cloud" size={22} />
                <span className={`sync-dot sync-dot--badge sync-status--${props.syncStatus}`} aria-hidden="true" />
              </span>
              <span className="setting__text">
                <span className="setting__title">Chiave di famiglia</span>
                <span className="muted small">{statusText[props.syncStatus]}</span>
              </span>
              <Icon name="chevron" size={20} />
            </button>
            <button type="button" className="setting" role="switch" aria-checked={props.theme === 'night'} onClick={props.onToggleTheme}>
              <span className="setting__icon">
                <Icon name={props.theme === 'night' ? 'moon' : 'sun'} size={22} />
              </span>
              <span className="setting__text">
                <span className="setting__title">Tema notte</span>
                <span className="muted small">{props.theme === 'night' ? 'Colori scuri' : 'Colori chiari'}</span>
              </span>
              <span className="switch" aria-hidden="true">
                <span className="switch__knob" />
              </span>
            </button>
            <button type="button" className="setting" role="switch" aria-checked={props.simple} onClick={() => props.onSimple(!props.simple)}>
              <span className="setting__icon">
                <span className="setting__aa" aria-hidden="true">Aa</span>
              </span>
              <span className="setting__text">
                <span className="setting__title">Versione semplice</span>
                <span className="muted small">Scritte più grandi, parole al posto dei simboli</span>
              </span>
              <span className="switch" aria-hidden="true">
                <span className="switch__knob" />
              </span>
            </button>
            <button type="button" className="setting" onClick={props.onResetTour}>
              <span className="setting__icon">
                <Icon name="help" size={22} stroke={1.9} />
              </span>
              <span className="setting__text">
                <span className="setting__title">Guida</span>
                <span className="muted small">Fatela ripartire in ogni pagina</span>
              </span>
              <Icon name="chevron" size={20} />
            </button>
          </div>
        </section>

        {members.length > 0 && (
          <section className="stack stack--tight">
            <div className="row-between">
              <h3 className="h3">Con chi condividi le canzoni</h3>
            </div>
            <div className="members glass" style={{ gridTemplateColumns: `repeat(${Math.min(members.length, 4)}, minmax(0, 1fr))` }}>
              {members.map((m) => {
                const mine = m.id === me;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className="member"
                    aria-pressed={mine}
                    onClick={() => props.onMe(mine ? null : m.id)}
                  >
                    <span className={`avatar${mine ? ' avatar--me' : ''}`}>{memberIni(m)}</span>
                    <span className="member__name">{m.name}</span>
                    <span className="member__tag">{mine ? 'sei tu' : ' '}</span>
                  </button>
                );
              })}
            </div>
            <p className="muted small">
              {meMember ? 'Tocca un altro nome se il telefono è di qualcun altro.' : 'Tocca il tuo nome: resta solo su questo telefono.'}
            </p>
          </section>
        )}

        <section className="stats">
          <div className="stat">
            <span className="stat__num">{all.length}</span>
            <span className="muted small">{all.length === 1 ? 'serata' : 'serate'}</span>
          </div>
          <div className="stat">
            <span className="stat__num">{mySung}</span>
            <span className="muted small">{meMember ? 'cantate da te' : 'canzoni cantate'}</span>
          </div>
          <div className="stat">
            <span className="stat__text">{fav}</span>
            <span className="muted small">locale più frequentato</span>
          </div>
        </section>

        <section className="stack stack--tight profile__nights">
          <h3 className="h3">Le serate</h3>
          {all.length === 0 && (
            <p className="muted body">Ancora nessuna serata nel registro. La prima si inizia dalla home, con «Pesca».</p>
          )}
          {all.map((n) => {
            const b = nightBadge(n.startedAt);
            const isLive = live?.id === n.id;
            const count = sungCount(n);
            const who = singersOf(n, members);
            return (
              <button key={n.id} type="button" className="night-row glass" onClick={() => props.onOpen(n.id)}>
                <span className="cal">
                  <span className="cal__dow">{b.dow}</span>
                  <span className="cal__day">{b.day}</span>
                  <span className="cal__mon">{b.mon}</span>
                </span>
                <span className="night-row__text">
                  <span className="night-row__title">
                    {n.locale || 'Serata karaoke'}
                    {isLive && <span className="pill">In corso</span>}
                  </span>
                  {(n.paese || n.dj) && (
                    <span className="muted small">{[n.paese, n.dj && `DJ ${n.dj}`].filter(Boolean).join(' · ')}</span>
                  )}
                  <span className="muted small">
                    {plural(count, 'canzone', 'canzoni')}
                    {who && ` · ${who}`}
                  </span>
                </span>
                <Icon name="chevron" size={20} />
              </button>
            );
          })}
        </section>
      </div>
    </main>
  );
}

export function NightDetail(props: {
  night: LiveNight | PastNight;
  live: boolean;
  members: Member[];
  /** Tutte le canzoni: titolo e artista delle cantate si leggono da qui, così una correzione si vede subito. */
  allSongs: Song[];
  onBack: () => void;
  /** Solo per la serata in corso: apre il foglio per segnare una canzone cantata a mano. */
  onAddSung?: () => void;
  /** Toglie una canzone segnata per sbaglio (chiave `${id}:${at}`). */
  onRemove?: (key: string) => void;
  /** Serata in corso: canzoni messe per dopo (con «Scritta» e la × per toglierle). */
  later?: Song[];
  onSungLater?: (id: string) => void;
  onUnlater?: (id: string) => void;
  /** Elimina la serata dal registro (solo serate chiuse, solo per Ester). */
  onDelete?: () => void;
}) {
  const { night: n, members } = props;
  const [asking, setAsking] = useState<string | null>(null);
  const [askDelete, setAskDelete] = useState(false);
  // Titolo e artista attuali della canzone (corretti in Modifica); la copia nella serata resta per le canzoni
  // che non ci sono più.
  const byId = new Map(props.allSongs.map((x) => [x.id, x]));
  const songs = sungList(n).map((e) => {
    const cur = byId.get(e.id);
    return cur ? { ...e, title: cur.title, artist: cur.artist } : e;
  });
  const who = singersOf(n, members);
  const past = n as PastNight;
  const when = props.live
    ? `Iniziata alle ${hm(n.startedAt)}`
    : past.auto
      ? `Dalle ${hm(n.startedAt)} · chiusa da sola`
      : `Dalle ${hm(n.startedAt)} alle ${hm(past.closedAt)}`;
  return (
    <main className="screen screen--bar" data-page="detail">
      <TopBar
        title={props.live ? 'Stasera' : nightTitle(n.startedAt)}
        onBack={props.onBack}
        backLabel="Indietro"
        action={props.live ? <span className="pill pill--lg">In corso</span> : undefined}
      />
      <div className="profile profile--fixed">
        <div className="facts glass">
          <div className="fact">
            <Icon name="pin" size={22} />
            <span className="fact__text">
              <strong>{n.locale || 'Locale non segnato'}</strong>
              {n.paese && <span className="muted small">{n.paese}</span>}
            </span>
          </div>
          {n.dj && (
            <div className="fact">
              <Icon name="headphones" size={22} />
              <span>
                DJ <strong>{n.dj}</strong>
              </span>
            </div>
          )}
          <div className="fact">
            <Icon name="calendar" size={22} />
            <span>{props.live ? when : `${nightTitle(n.startedAt)} · ${when}`}</span>
          </div>
          <div className="fact">
            <Icon name="group" size={22} />
            <span>{who ? `Hanno cantato ${who}` : 'Nessuno ha ancora cantato'}</span>
          </div>
        </div>

        {props.onAddSung && (
          <button type="button" className="btn-glass btn-glass--sm" onClick={props.onAddSung}>
            <Icon name="plus" size={22} />
            Aggiungi una canzone
          </button>
        )}
        {props.onDelete &&
          (askDelete ? (
            <div className="delete-ask" role="group" aria-label="Eliminare la serata?">
              <span className="body">Eliminarla dal registro, per tutti?</span>
              <button type="button" className="sung__btn" onClick={() => setAskDelete(false)}>
                No
              </button>
              <button type="button" className="sung__btn sung__btn--danger" onClick={props.onDelete}>
                Elimina
              </button>
            </div>
          ) : (
            <button type="button" className="btn-glass btn-glass--sm btn-danger" onClick={() => setAskDelete(true)}>
              <Icon name="close" size={22} />
              Elimina la serata
            </button>
          ))}
      </div>
      <div className="scroll profile profile--list">
        {props.later && props.later.length > 0 && (
          <section className="stack stack--tight">
            <h3 className="h3">
              <Icon name="star" size={18} filled /> Per dopo
            </h3>
            <p className="muted small">Da scrivere quando passa il DJ.</p>
            <ul className="sung">
              {props.later.map((s) => (
                <li key={s.id} className="sung__row">
                  <span className="sung__text">
                    <span className="sung__title">{s.title}</span>
                    <span className="muted small">{[s.artist, keyText(s.key)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <button type="button" className="sung__btn sung__btn--primary" onClick={() => props.onSungLater?.(s.id)}>
                    Scritta
                  </button>
                  <button
                    type="button"
                    className="sung__x has-word"
                    aria-label={`Togli ${s.title} da quelle per dopo`}
                    onClick={() => props.onUnlater?.(s.id)}
                  >
                    <Icon name="close" size={18} />
                    <span className="simple-only" aria-hidden="true">
                      Togli
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="stack stack--tight">
          <h3 className="h3">{plural(songs.length, 'canzone cantata', 'canzoni cantate')}</h3>
          {songs.length === 0 && (
            <p className="muted body">{props.live ? 'Ancora nessuna canzone: pescate la prima!' : 'Nessuna canzone cantata.'}</p>
          )}
          <ol className="sung">
            {songs.map((e, i) => {
              const k = `${e.id}:${e.at}`;
              return (
                <li key={k} className="sung__row">
                  <span className="sung__n">{i + 1}</span>
                  <span className="sung__text">
                    <span className="sung__title">{e.title}</span>
                    <span className="muted small">
                      {asking === k
                        ? 'Toglierla dalla serata?'
                        : [e.artist, whoSang(e.who, members)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {asking === k ? (
                    <>
                      <button type="button" className="sung__btn" onClick={() => setAsking(null)}>
                        No
                      </button>
                      <button
                        type="button"
                        className="sung__btn sung__btn--danger"
                        onClick={() => {
                          setAsking(null);
                          props.onRemove?.(k);
                        }}
                      >
                        Togli
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="key-pill">{keyText(e.key)}</span>
                      {props.onRemove && (
                        <button
                          type="button"
                          className="sung__x has-word"
                          aria-label={`Togli ${e.title} dalla serata`}
                          onClick={() => setAsking(k)}
                        >
                          <Icon name="close" size={18} />
                          <span className="simple-only" aria-hidden="true">
                            Togli
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </main>
  );
}

/** Foglio "Inizia serata": locale, paese e DJ (tutti facoltativi), con i locali delle serate passate. */
export function StartSheet(props: {
  history: PastNight[];
  /** Canzoni segnate per la prossima serata: diventano quelle per dopo. */
  nextCount: number;
  onStart: (info: { locale: string; paese: string; dj: string }) => void;
  onCancel: () => void;
}) {
  const [locale, setLocale] = useState('');
  const [paese, setPaese] = useState('');
  const [dj, setDj] = useState('');
  /** Si è provato a iniziare: i campi vuoti diventano rossi (locale, paese e DJ sono obbligatori). */
  const [tried, setTried] = useState(false);
  const miss = { locale: !locale.trim(), paese: !paese.trim(), dj: !dj.trim() };
  const err = (k: keyof typeof miss) => tried && miss[k];
  // Locali già visti, dal più recente, con paese e DJ dell'ultima volta.
  const sugg: PastNight[] = [];
  for (const n of props.history) {
    if (n.locale && !sugg.some((x) => x.locale.toLowerCase() === n.locale.toLowerCase())) sugg.push(n);
    if (sugg.length === 3) break;
  }
  const now = Date.now();
  return (
    <Sheet label="Inizia serata" page="start" onCancel={props.onCancel}>
      <div className="sheet__head">
        <h2 className="display display--sm">Inizia serata</h2>
        <p className="muted">
          {nightTitle(now)} · dalle {hm(now)}
        </p>
      </div>
      <form
        className="sheet__form"
        onSubmit={(e) => {
          e.preventDefault();
          if (miss.locale || miss.paese || miss.dj) {
            setTried(true);
            const first = (['locale', 'paese', 'dj'] as const).find((k) => miss[k]);
            e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
            return;
          }
          props.onStart({ locale: locale.trim(), paese: paese.trim(), dj: dj.trim() });
        }}
      >
        <label className="field">
          Locale
          <input
            type="text"
            name="locale"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
            placeholder="es. Bar Centrale"
            autoComplete="off"
            aria-invalid={err('locale')}
          />
        </label>
        {err('locale') && <p className="error error--inline">Scrivi il locale</p>}
        {sugg.length > 0 && (
          <div className="chips chips--sugg">
            {sugg.map((n) => (
              <button
                key={n.id}
                type="button"
                className="chip chip--soft"
                onClick={() => {
                  setLocale(n.locale);
                  setPaese(n.paese);
                  setDj(n.dj);
                }}
              >
                <Icon name="clock" size={16} />
                {n.locale}
              </button>
            ))}
          </div>
        )}
        <div className="grid2 grid2--tight">
          <label className="field">
            Paese
            <input
              type="text"
              name="paese"
              value={paese}
              onChange={(e) => setPaese(e.target.value)}
              placeholder="es. Salerno"
              autoComplete="off"
              aria-invalid={err('paese')}
            />
            {err('paese') && <span className="error error--inline">Scrivi il paese</span>}
          </label>
          <label className="field">
            DJ
            <input
              type="text"
              name="dj"
              value={dj}
              onChange={(e) => setDj(e.target.value)}
              placeholder="es. Marco"
              autoComplete="off"
              aria-invalid={err('dj')}
            />
            {err('dj') && <span className="error error--inline">Scrivi il DJ</span>}
          </label>
        </div>
        <p className="muted small">Servono tutti e tre. Anche l'altro telefono vedrà la serata.</p>
        {props.nextCount > 0 && (
          <p className="body sheet__next">
            <Icon name="star" size={18} filled /> {plural(props.nextCount, 'canzone scelta', 'canzoni scelte')} per questa
            serata: le trovate in «Per dopo».
          </p>
        )}
        <button type="submit" className="btn-primary">
          <Icon name="mic" size={22} stroke={1.7} />
          Si comincia!
        </button>
      </form>
    </Sheet>
  );
}

export function CloseSheet(props: { live: LiveNight; onClose: () => void; onCancel: () => void }) {
  const n = props.live;
  const count = sungCount(n);
  return (
    <Sheet label="Chiudi serata" page="close" onCancel={props.onCancel}>
      <h2 className="display display--sm">Chiudi la serata?</h2>
      <div className="sheet__summary">
        <strong>{[n.locale || 'Serata karaoke', n.paese].filter(Boolean).join(' · ')}</strong>
        <span className="muted">{[n.dj && `DJ ${n.dj}`, plural(count, 'canzone cantata', 'canzoni cantate')].filter(Boolean).join(' · ')}</span>
      </div>
      <p className="muted body">
        Finisce nel registro del profilo e le canzoni tornano tutte in pesca per la prossima serata. Se ve ne
        dimenticate, si chiude da sola a mezzogiorno.
      </p>
      <button type="button" className="btn-primary" onClick={props.onClose}>
        Chiudi e salva
      </button>
      <button type="button" className="btn-glass" onClick={props.onCancel}>
        Si canta ancora
      </button>
    </Sheet>
  );
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Foglio "Aggiungi una canzone": cantata senza passare dalla pesca, oppure messa per dopo. */
export function AddSungSheet(props: {
  songs: Song[];
  members: Member[];
  /** Chi canta adesso secondo la home: proposto come cantante. */
  who: PersonId[];
  /** Canzoni messe da parte per dopo: proposte per prime. */
  later: string[];
  onAdd: (id: string, who: PersonId[]) => void;
  /** Mette la canzone per dopo: la volete cantare ma non l'avete ancora chiesta. */
  onLater: (id: string) => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [who, setWho] = useState<PersonId[]>(props.who);
  const q = norm(query);
  const results = q
    ? props.songs.filter((s) => norm(`${s.title} ${s.artist}`).includes(q)).slice(0, 8)
    : props.later.map((id) => props.songs.find((s) => s.id === id)).filter((s): s is Song => !!s);
  const picked = props.songs.find((s) => s.id === pick) ?? null;
  const toggle = (id: PersonId) => setWho(who.includes(id) ? who.filter((x) => x !== id) : [...who, id]);
  return (
    <Sheet label="Aggiungi una canzone" page="addsung" onCancel={props.onCancel}>
      <div className="sheet__head">
        <h2 className="display display--sm">Aggiungi una canzone</h2>
        <p className="muted">Scelta senza pescarla: già cantata, oppure da cantare più tardi.</p>
      </div>
      <label className="field">
        Canzone
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPick(null);
          }}
          placeholder="Cerca titolo o artista"
          autoComplete="off"
        />
      </label>
      {!q && results.length > 0 && <p className="muted small">Quelle messe da parte per dopo:</p>}
      {q && results.length === 0 && <p className="muted small">Nessuna canzone trovata: aggiungila prima da «Le canzoni».</p>}
      {results.length > 0 && (
        <div className="pick-list">
          {results.map((s) => (
            <button
              key={s.id}
              type="button"
              className="pick"
              aria-pressed={pick === s.id}
              onClick={() => setPick(pick === s.id ? null : s.id)}
            >
              <span className="sung__text">
                <span className="sung__title">{s.title}</span>
                {s.artist && <span className="muted small">{s.artist}</span>}
              </span>
              <span className="key-pill">{keyText(s.key)}</span>
            </button>
          ))}
        </div>
      )}
      {props.members.length > 0 && (
        <div className="stack stack--tight">
          <span className="field-label">Chi l'ha cantata?</span>
          <div className="chips">
            {props.members.map((m) => (
              <Chip key={m.id} selected={who.includes(m.id)} onClick={() => toggle(m.id)}>
                {m.name}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <button
        type="button"
        className="btn-primary"
        disabled={!picked || who.length === 0}
        onClick={() => picked && props.onAdd(picked.id, who)}
      >
        <Icon name="mic" size={22} stroke={1.7} />
        {picked ? 'Segna come cantata' : 'Scegli la canzone'}
      </button>
      <button
        type="button"
        className="btn-glass"
        disabled={!picked || props.later.includes(picked.id)}
        onClick={() => picked && props.onLater(picked.id)}
      >
        <Icon name="star" size={22} />
        {picked && props.later.includes(picked.id) ? 'È già per dopo' : 'Per dopo'}
      </button>
    </Sheet>
  );
}

/**
 * Foglio che sale dal basso. Si chiude toccando fuori, con la freccia indietro o trascinandolo verso il
 * basso dalla parte alta (il trattino e il titolo).
 */
function Sheet({
  label,
  page,
  onCancel,
  children,
}: {
  label: string;
  /** Pagina per la guida (data-page). */
  page: string;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  const [dy, setDy] = useState(0);
  const drag = useRef<{ y: number; t: number; id: number } | null>(null);
  const end = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const moved = e.clientY - d.y;
    const fast = moved > 30 && moved / Math.max(1, e.timeStamp - d.t) > 0.5;
    if (moved > 90 || fast) onCancel();
    else setDy(0);
  };
  return (
    <div className="sheet-layer">
      <button type="button" className="sheet-scrim" aria-label="Chiudi" onClick={onCancel} />
      <div
        className={`sheet${drag.current ? ' sheet--drag' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        data-page={page}
        style={dy ? { transform: `translateY(${dy}px)` } : undefined}
        onPointerDown={(e) => {
          const t = e.target as HTMLElement;
          if (!t.closest('.sheet__drag, .sheet__head, .sheet > h2') || t.closest('button, input')) return;
          drag.current = { y: e.clientY, t: e.timeStamp, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && d.id === e.pointerId) setDy(Math.max(0, e.clientY - d.y));
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <span className="sheet__drag" aria-hidden="true">
          <span className="sheet__grip" />
        </span>
        <HelpButton />
        {children}
      </div>
    </div>
  );
}
