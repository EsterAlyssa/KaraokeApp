import { useState } from 'react';
import { TopBar } from '../components/Chip';
import { Icon } from '../components/Icon';
import type { GroupInfo } from '../lib/group';
import { statusText, type SyncStatus } from '../lib/sync';

export function SyncSettings({
  code,
  group,
  status,
  lastSync,
  detail,
  onSaveCode,
  onSyncNow,
  onCreateFamily,
  onBack,
}: {
  code: string;
  /** Il gruppo della chiave (null finché il server non l'ha riconosciuta). */
  group: GroupInfo | null;
  status: SyncStatus;
  lastSync: number | null;
  /** Motivo tecnico dell'errore, per capire cosa non va. */
  detail: string;
  onSaveCode: (code: string) => void;
  onSyncNow: () => void;
  /** Apre "Crea la tua famiglia". */
  onCreateFamily: () => void;
  onBack: () => void;
}) {
  const [value, setValue] = useState(code);
  const [show, setShow] = useState(false);
  const time = lastSync
    ? new Date(lastSync).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <main className="screen screen--bar" data-page="sync">
      <TopBar title="Chiave di famiglia" onBack={onBack} />
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onSaveCode(value.trim());
        }}
      >
        <p className="muted body">
          La chiave di famiglia apre le canzoni del vostro gruppo: chi ha la stessa chiave vede le stesse canzoni,
          con le stesse tonalità. Senza chiave non si vede nessuna canzone. Senza rete l'app funziona lo stesso
          e si mette in pari dopo.
        </p>

        <div className="field">
          <label htmlFor="family-key">Chiave di famiglia</label>
          <div className="secret">
            <input
              id="family-key"
              type={show ? 'text' : 'password'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="La stessa su tutti i telefoni"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="secret__eye has-word"
              aria-label={show ? 'Nascondi la chiave' : 'Mostra la chiave'}
              aria-pressed={show}
              onClick={() => setShow(!show)}
            >
              <Icon name={show ? 'eyeOff' : 'eye'} size={24} />
              <span className="simple-only" aria-hidden="true">
                {show ? 'Nascondi' : 'Mostra'}
              </span>
            </button>
          </div>
        </div>

        {group && (
          <p className="muted body">
            Gruppo <strong>{group.name}</strong>: {group.members.map((m) => m.name).join(', ')}
          </p>
        )}

        <div className={`sync-status sync-status--${status}`} role="status">
          <span className="sync-dot" aria-hidden="true" />
          <span>
            {statusText[status]}
            {status === 'ok' && time ? ` alle ${time}` : ''}
          </span>
        </div>
        {status === 'error' && detail && <p className="muted small">Dettaglio: {detail}</p>}
        {status === 'wrong_code' && (
          <p className="muted small">
            Nessun gruppo ha questa chiave. Maiuscole e spazi ai lati non contano.
          </p>
        )}

        <button type="submit" className="btn-primary">
          Salva chiave
        </button>
        {code && (
          <button type="button" className="btn-glass" onClick={onSyncNow}>
            Sincronizza ora
          </button>
        )}

        {!group && (
          <div className="new-family">
            <p className="muted body">Non avete ancora una chiave?</p>
            <button type="button" className="btn-glass" onClick={onCreateFamily}>
              <Icon name="group" size={22} />
              Crea la tua famiglia
            </button>
          </div>
        )}
      </form>
    </main>
  );
}
