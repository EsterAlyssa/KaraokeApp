// Home: due parti grandi (Pesca e Le canzoni) e il bottone del profilo, dove stanno tema, chiave di
// famiglia, sincronizzazione, statistiche e la versione semplice.
import { Icon } from '../components/Icon';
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
  const drawSub = !hasGroup
    ? 'Serve la chiave di famiglia'
    : live
      ? [live.locale || 'Serata in corso', plural(sungCount(live), 'cantata', 'cantate'), props.laterCount ? `${props.laterCount} per dopo` : '']
          .filter(Boolean)
          .join(' · ')
      : props.nextCount
        ? `Inizia la serata · ${props.nextCount} già scelte`
        : 'Si pesca in serata: tocca per iniziarla';

  return (
    <main className="screen home home--main" {...props.swipe}>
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
        <div className="home__titles">
          <span className="eyebrow">Stasera si canta</span>
          <h1 className="display">
            Karaoke <em>di casa</em>
          </h1>
        </div>
        <button type="button" className="simple-only text-btn" onClick={props.onProfile}>
          Profilo
        </button>
      </div>

      {!hasGroup && (
        <button type="button" className="btn-glass" onClick={props.onSync}>
          <Icon name="cloud" stroke={1.5} />
          Inserisci la chiave di famiglia
        </button>
      )}

      <div className="tiles">
        <button type="button" className="tile tile--draw" onClick={props.onDraw} disabled={!hasGroup}>
          <span className="tile__icon">
            <Icon name="dice" size={40} stroke={1.5} />
          </span>
          <span className="tile__text">
            <span className="tile__title">Pesca</span>
            <span className="tile__sub">{drawSub}</span>
          </span>
          {live && <span className="pill tile__pill">Serata in corso</span>}
        </button>
        <button type="button" className="tile tile--list" onClick={props.onList} disabled={!hasGroup}>
          <span className="tile__icon">
            <Icon name="list" size={40} stroke={1.5} />
          </span>
          <span className="tile__text">
            <span className="tile__title">Le canzoni</span>
            <span className="tile__sub">{hasGroup ? `${props.songCount} canzoni · cerca, modifica, aggiungi` : 'Serve la chiave di famiglia'}</span>
          </span>
        </button>
      </div>
    </main>
  );
}
