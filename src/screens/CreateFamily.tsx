// "Crea la tua famiglia" (2026-12-12): per chi non ha ancora una chiave di famiglia.
// Si scelgono nome della famiglia, chiave e componenti; il server crea il gruppo (api/family.ts),
// poi la chiave si scrive sugli altri telefoni della famiglia.
import { useState } from 'react';
import { TopBar } from '../components/Chip';
import { Icon } from '../components/Icon';
import { createFamily } from '../lib/sync';
import type { GroupInfo } from '../lib/group';

const MIN_CODE = 6;
const MAX_MEMBERS = 10;

const ERRORS: Record<string, string> = {
  name: 'Scrivete il nome della famiglia.',
  code_short: `La chiave deve avere almeno ${MIN_CODE} caratteri.`,
  code_taken: 'Questa chiave è già usata: sceglietene un\'altra.',
  members: 'Scrivete almeno un nome.',
  members_twice: 'Due componenti hanno lo stesso nome: aggiungete un\'iniziale per distinguerli.',
  invite: 'Codice d\'invito sbagliato o mancante: chiedetelo a chi vi ha dato l\'app.',
  offline: 'Serve la rete per creare la famiglia. Riprovate quando c\'è.',
};

export function CreateFamily({
  onBack,
  onCreated,
}: {
  onBack: () => void;
  /** Famiglia creata: salva la chiave (e "chi sono" = il primo nome). */
  onCreated: (code: string, group: GroupInfo) => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [members, setMembers] = useState<string[]>(['', '']);
  const [invite, setInvite] = useState('');
  const [askInvite, setAskInvite] = useState(false);
  const [error, setError] = useState('');
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filled = members.map((m) => m.trim()).filter(Boolean);

  const submit = async () => {
    // Prima i controlli che si possono fare sul telefono.
    const local = !name.trim()
      ? 'name'
      : code.trim().length < MIN_CODE
        ? 'code_short'
        : !filled.length
          ? 'members'
          : new Set(filled.map((m) => m.toLowerCase())).size !== filled.length
            ? 'members_twice'
            : null;
    if (local) {
      setBad(local);
      setError(ERRORS[local]);
      return;
    }
    setBusy(true);
    setError('');
    setBad(null);
    const r = await createFamily({ name: name.trim(), code: code.trim(), members: filled, invite: invite.trim() });
    setBusy(false);
    if (r.group) {
      onCreated(code.trim(), r.group);
      return;
    }
    if (r.error === 'invite') setAskInvite(true);
    setBad(r.error ?? null);
    setError(ERRORS[r.error ?? ''] ?? `Non è andata, riprovate tra poco${r.detail ? ` (${r.detail})` : ''}.`);
  };

  const setMember = (i: number, v: string) => setMembers(members.map((m, k) => (k === i ? v : m)));

  return (
    <main className="screen screen--bar" data-page="family">
      <TopBar title="Crea la tua famiglia" onBack={onBack} backLabel="Indietro" />
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit();
        }}
      >
        <p className="muted body">
          Ogni famiglia ha le sue canzoni, le sue tonalità e le sue serate. Le altre famiglie non le vedono.
          Si parte senza canzoni: le aggiungete voi.
        </p>

        <div className="field family-name">
          <label htmlFor="family-name">Nome della famiglia</label>
          <input
            id="family-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Es. Famiglia Rossi"
            maxLength={40}
            aria-invalid={bad === 'name'}
          />
        </div>

        <div className="field family-key">
          <label htmlFor="new-family-key">Chiave di famiglia</label>
          <div className="secret">
            <input
              id="new-family-key"
              type={show ? 'text' : 'password'}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={`Almeno ${MIN_CODE} caratteri`}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={bad === 'code_short' || bad === 'code_taken'}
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
          <span className="muted small family-hint">
            Inventatela voi e scrivetela uguale su tutti i telefoni della famiglia. Tenetela per voi: chi la conosce
            vede e cambia le vostre canzoni.
          </span>
        </div>

        <fieldset className="field family-members">
          <legend>Chi canta</legend>
          <span className="muted small family-hint">Il primo nome sei tu. Sono i nomi nei bollini «Chi canta?».</span>
          {members.map((m, i) => (
            <div className="family-member" key={i}>
              <input
                value={m}
                onChange={(e) => setMember(i, e.target.value)}
                placeholder={i === 0 ? 'Il tuo nome' : `Nome ${i + 1}`}
                aria-label={i === 0 ? 'Il tuo nome' : `Nome del componente ${i + 1}`}
                maxLength={30}
                aria-invalid={(bad === 'members' && i === 0) || bad === 'members_twice'}
              />
              {members.length > 1 && (
                <button
                  type="button"
                  className="sung__x has-word"
                  aria-label={`Togli ${m.trim() || `il nome ${i + 1}`}`}
                  onClick={() => setMembers(members.filter((_, k) => k !== i))}
                >
                  <Icon name="close" size={20} />
                  <span className="simple-only" aria-hidden="true">
                    Togli
                  </span>
                </button>
              )}
            </div>
          ))}
          {members.length < MAX_MEMBERS && (
            <button type="button" className="btn-glass btn-glass--sm" onClick={() => setMembers([...members, ''])}>
              <Icon name="plus" size={22} />
              Aggiungi un nome
            </button>
          )}
        </fieldset>

        {askInvite && (
          <div className="field">
            <label htmlFor="invite">Codice d'invito</label>
            <input
              id="invite"
              value={invite}
              onChange={(e) => setInvite(e.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              aria-invalid={bad === 'invite'}
            />
          </div>
        )}

        {error && (
          <p className="error family-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Creo la famiglia…' : 'Crea la famiglia'}
        </button>
      </form>
    </main>
  );
}
