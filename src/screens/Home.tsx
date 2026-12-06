// Home: minimal. In alto il profilo (tema, chiave di famiglia, sync, statistiche, versione semplice),
// al centro l'illustrazione dei due microfoni e tanto spazio vuoto, in basso due bottoni con disegno:
// Pesca e Le canzoni.
import { Icon } from '../components/Icon';
import { HelpButton } from '../components/Tour';
import { plural } from '../lib/format';
import { sungCount, type LiveNight } from '../lib/night';
import { statusText, type SyncStatus } from '../lib/sync';
import { memberIni, type Member } from '../lib/types';

export function Home(props: {
  syncStatus: SyncStatus;
  /** Quante canzoni ha il gruppo. */
  songCount: number;
  /** C'è una chiave di famiglia valida? Senza, nessuna canzone. */
  hasGroup: boolean;
  /** Chi sono io su questo telefono (per l'iniziale sul bottone del profilo). */
  me: Member | null;
  onProfile: () => void;
  onSync: () => void;
  /** Pesca: con la serata in corso apre la pesca, altrimenti "Inizia serata". */
  onDraw: () => void;
  onList: () => void;
  /** Serata al locale in corso. */
  live: LiveNight | null;
  laterCount: number;
  /** Canzoni segnate per la prossima serata. */
  nextCount: number;
  /** Gestori dello swipe verso destra (apre il profilo). */
  swipe?: React.HTMLAttributes<HTMLElement>;
}) {
  const { live, hasGroup } = props;
  const status = live
    ? `${live.locale || 'Serata in corso'} · ${plural(sungCount(live), 'cantata', 'cantate')}`
    : props.nextCount
      ? `${plural(props.nextCount, 'canzone scelta', 'canzoni scelte')} per la prossima serata`
      : '';

  return (
    <main className="screen home home--main" data-page="home" {...props.swipe}>
      <div className="home__head">
        <button
          type="button"
          className="round round--lg glass me-btn"
          aria-label={`Profilo e impostazioni · sincronizzazione: ${statusText[props.syncStatus]}`}
          onClick={props.onProfile}
        >
          <span className="avatar avatar--sm">{props.me ? memberIni(props.me) : <Icon name="user" size={20} />}</span>
          <span className={`sync-dot sync-dot--badge sync-status--${props.syncStatus}`} aria-hidden="true" />
        </button>
        <button type="button" className="simple-only text-btn" onClick={props.onProfile}>
          Profilo
        </button>
        <HelpButton />
      </div>

      <div className="hero">
        <MicsArt />
        <span className="eyebrow">Stasera si canta</span>
        <h1 className="display hero__title">
          Karaoke <em>di casa</em>
        </h1>
        {hasGroup && status && (
          <p className={`hero__status${live ? ' hero__status--live' : ''}`}>
            <Icon name={live ? 'mic' : 'star'} size={16} filled={!live} />
            {status}
          </p>
        )}
        {!hasGroup && (
          <button type="button" className="btn-glass btn-glass--sm hero__key" onClick={props.onSync}>
            <Icon name="cloud" stroke={1.5} />
            Inserisci la chiave di famiglia
          </button>
        )}
      </div>

      <div className="home-btns">
        <button type="button" className="home-btn home-btn--draw" onClick={props.onDraw} disabled={!hasGroup}>
          <DiceArt />
          <span className="home-btn__title">Pesca</span>
          <span className="home-btn__sub">
            {live ? (props.laterCount ? `${props.laterCount} per dopo` : 'Serata in corso') : 'Inizia la serata'}
          </span>
        </button>
        <button type="button" className="home-btn" onClick={props.onList} disabled={!hasGroup}>
          <SongsArt />
          <span className="home-btn__title">Le canzoni</span>
          <span className="home-btn__sub">{hasGroup ? `${props.songCount} canzoni` : '—'}</span>
        </button>
      </div>
    </main>
  );
}

/** I due microfoni con la testa a dado dell'icona dell'app, nei colori del tema. */
function MicsArt() {
  const mic = (x: number, flip: boolean, head: string, ring: string, dots: string) => (
    <g transform={`translate(${x} 206) ${flip ? 'scale(-1 1) ' : ''}rotate(-17)`}>
      <path d="M-22 96H22L15 246a15 15 0 0 1-30 0z" fill="var(--ink)" />
      <rect x="-36" y="70" width="72" height="32" rx="16" fill={ring} />
      <rect x="-76" y="-76" width="152" height="152" rx="40" fill={head} />
      <g fill={dots}>
        {[[-38, -38], [38, -38], [0, 0], [-38, 38], [38, 38]].map(([cx, cy]) => (
          <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="15" />
        ))}
      </g>
    </g>
  );
  return (
    <svg className="hero__art" viewBox="40 20 432 440" aria-hidden="true">
      {mic(150, false, 'var(--art-a)', 'var(--art-a2)', 'var(--art-ad)')}
      {mic(362, true, 'var(--art-b)', 'var(--art-b2)', 'var(--art-bd)')}
      <g fill="var(--primary)">
        <ellipse cx="240" cy="128" rx="24" ry="19" transform="rotate(-20 240 128)" />
        <rect x="252" y="46" width="13" height="84" rx="6.5" />
        <path d="M258.5 46c18 6 34 18 38 38-10-9-22-14-38-15z" />
      </g>
    </svg>
  );
}

/** Due dadi: la pesca. */
function DiceArt() {
  const die = (x: number, y: number, r: number, fill: string, dot: string, pts: number[][]) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <rect x="-20" y="-20" width="40" height="40" rx="11" fill={fill} />
      {pts.map(([cx, cy]) => (
        <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="4" fill={dot} />
      ))}
    </g>
  );
  return (
    <svg className="home-btn__art" viewBox="0 0 96 64" aria-hidden="true">
      {die(34, 36, -14, 'var(--art-a)', 'var(--art-ad)', [[-9, -9], [9, -9], [0, 0], [-9, 9], [9, 9]])}
      {die(64, 30, 12, 'var(--art-b)', 'var(--art-bd)', [[-9, -9], [0, 0], [9, 9]])}
    </svg>
  );
}

/** Pila di schede con una nota: l'elenco delle canzoni. */
function SongsArt() {
  return (
    <svg className="home-btn__art" viewBox="0 0 96 64" aria-hidden="true">
      <rect x="26" y="10" width="50" height="44" rx="9" fill="var(--art-b)" transform="rotate(8 51 32)" />
      <rect x="20" y="10" width="50" height="44" rx="9" fill="var(--art-a)" />
      <g stroke="var(--art-ad)" strokeWidth="3.4" strokeLinecap="round">
        <path d="M29 22h22M29 31h30M29 40h16" />
      </g>
      <g fill="var(--primary)">
        <circle cx="62" cy="45" r="5.5" />
        <rect x="65" y="27" width="3" height="18" rx="1.5" />
      </g>
    </svg>
  );
}
