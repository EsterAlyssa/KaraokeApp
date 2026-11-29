import { useCallback, useEffect, useRef, useState } from 'react';
import { draw } from './lib/draw';
import { today } from './lib/format';
import { mergeSongs } from './lib/merge';
import { markSeen, mergeNight, nightSignature, restartNight, seenIds, type NightState } from './lib/night';
import { FAMILY_GROUP_ID, type GroupInfo } from './lib/group';
import {
  hasOldSongs,
  loadNight,
  loadOnlyOriginal,
  loadSongs,
  loadTheme,
  saveNight,
  saveOnlyOriginal,
  saveSongs,
  saveTheme,
  type Theme,
} from './lib/storage';
import {
  getCode,
  loadGroup,
  saveGroup,
  setCode as storeCode,
  signature,
  syncAll,
  type SyncStatus,
} from './lib/sync';
import { normalizeSong } from './lib/people';
import { PEOPLE, setMembers, type Member, type MoodId, type PersonId, type Song } from './lib/types';
import { Home } from './screens/Home';
import { Draw, type DrawPhase } from './screens/Draw';
import { SongList, type ListView } from './screens/SongList';
import { AddSong } from './screens/AddSong';
import { SyncSettings } from './screens/SyncSettings';

type Screen = 'home' | 'draw' | 'list' | 'add' | 'edit' | 'sync';

/** Ogni quanto ricontrollare le novità dall'altro telefono, con l'app aperta. */
const POLL_MS = 60_000;

/**
 * Il gruppo all'apertura. I telefoni già in uso prima dei gruppi (chiave salvata, canzoni salvate,
 * gruppo ancora sconosciuto) sono della famiglia: così l'app funziona subito anche offline.
 */
function initialGroup(): GroupInfo | null {
  if (!getCode()) return null;
  const g = loadGroup();
  if (g) return g;
  return hasOldSongs() ? { id: FAMILY_GROUP_ID, name: 'Famiglia', members: PEOPLE } : null;
}

/** Chi è scelto di base in "Chi canta?": i primi due del gruppo. */
const defaultPeople = (members: Member[]) => members.slice(0, 2).map((m) => m.id);

export default function App() {
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [group, setGroup] = useState<GroupInfo | null>(initialGroup);
  const groupId = group?.id ?? null;
  const members = group?.members ?? [];
  setMembers(members); // per i testi "chi canta" (personName, whoText)
  const [songs, setSongs] = useState<Song[]>(() => loadSongs(groupId));
  const [night, setNight] = useState(() => loadNight(groupId));
  const [screen, setScreen] = useState<Screen>('home');
  const [people, setPeople] = useState<PersonId[]>(() => defaultPeople(members));
  const [moods, setMoods] = useState<MoodId[]>([]);
  const [onlyOriginal, setOnlyOriginal] = useState(loadOnlyOriginal);
  const [cur, setCur] = useState<string | null>(null);
  const [isOld, setIsOld] = useState(false);
  const [phase, setPhase] = useState<DrawPhase>('card');
  const [toast, setToast] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  /** Come era la lista prima di aprire Modifica/Aggiungi; si azzera tornando in home. */
  const listView = useRef<ListView | null>(null);
  /** Canzone appena modificata/aggiunta, da mostrare quando si torna alla lista. */
  const [focusId, setFocusId] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  // ---- sync ----
  const [code, setCode] = useState(getCode);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(getCode() ? 'syncing' : 'off');
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [syncDetail, setSyncDetail] = useState('');
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const nightRef = useRef(night);
  nightRef.current = night;
  const groupRef = useRef(group);
  groupRef.current = group;
  const codeRef = useRef(code);
  codeRef.current = code;
  /** Firma di tutto ciò che si sincronizza: canzoni + serata. */
  const fullSig = (list: Song[], n: NightState) => `${signature(list)}#${nightSignature(n)}`;
  const syncedSig = useRef<string | null>(null);
  const inFlight = useRef(false);

  const runSync = useCallback(async () => {
    if (!code || inFlight.current) return;
    inFlight.current = true;
    setSyncStatus('syncing');
    const r = await syncAll(songsRef.current, nightRef.current, code);
    inFlight.current = false;
    if (codeRef.current !== code) return; // nel frattempo la chiave è cambiata: risposta da buttare
    setSyncStatus(r.status);
    setSyncDetail(r.detail ?? '');
    if (r.status === 'wrong_code') {
      // Chiave non valida: nessun gruppo, nessuna canzone.
      saveGroup(null);
      setGroup(null);
      setSongs([]);
      setNight(loadNight(null));
      return;
    }
    if (r.status !== 'ok' || !r.songs || !r.group) return;
    setLastSync(Date.now());
    const serverSongs = r.songs.map(normalizeSong);
    const serverNight = r.night;
    const g = r.group;
    saveGroup(g);
    if (serverNight) syncedSig.current = fullSig(serverSongs, serverNight);
    if (groupRef.current?.id !== g.id) {
      // Gruppo nuovo (o appena scoperto): riparto dalle sue canzoni salvate su questo telefono.
      setGroup(g);
      setMembers(g.members);
      const mergedSongs = mergeSongs(loadSongs(g.id), serverSongs);
      setSongs(mergedSongs);
      setNight(serverNight ? mergeNight(loadNight(g.id), serverNight) : loadNight(g.id));
      setPeople(defaultPeople(g.members));
      return;
    }
    if (JSON.stringify(groupRef.current) !== JSON.stringify(g)) setGroup(g); // es. nomi cambiati sul server
    // Unisco anche con quello che è cambiato sul telefono mentre la richiesta era in viaggio.
    setSongs((local) => {
      const merged = mergeSongs(local, serverSongs);
      return signature(merged) === signature(local) ? local : merged;
    });
    if (serverNight) {
      setNight((local) => {
        const merged = mergeNight(local, serverNight);
        return nightSignature(merged) === nightSignature(local) ? local : merged;
      });
    }
  }, [code]);

  // Dopo ogni modifica locale: sync (con una piccola attesa per raggruppare i tocchi).
  useEffect(() => {
    if (!code || fullSig(songs, night) === syncedSig.current) return;
    const t = window.setTimeout(runSync, 1200);
    return () => window.clearTimeout(t);
  }, [songs, night, code, runSync]);

  // All'apertura, quando torna la rete, quando si torna sull'app, e ogni minuto.
  useEffect(() => {
    if (!code) return;
    runSync();
    const onVisible = () => document.visibilityState === 'visible' && runSync();
    window.addEventListener('online', runSync);
    document.addEventListener('visibilitychange', onVisible);
    const iv = window.setInterval(() => document.visibilityState === 'visible' && runSync(), POLL_MS);
    return () => {
      window.removeEventListener('online', runSync);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(iv);
    };
  }, [code, runSync]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);
  // Si salva solo dentro un gruppo: senza chiave non c'è niente da salvare.
  useEffect(() => {
    if (groupId) saveSongs(groupId, songs);
  }, [groupId, songs]);
  useEffect(() => {
    if (groupId) saveNight(groupId, night);
  }, [groupId, night]);
  // Se cambiano i componenti del gruppo, "Chi canta?" tiene solo chi c'è ancora.
  useEffect(() => {
    const ids = members.map((m) => m.id);
    setPeople((p) => {
      const kept = p.filter((x) => ids.includes(x));
      return kept.length === p.length ? p : kept.length ? kept : defaultPeople(members);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members.map((m) => m.id).join()]);
  useEffect(() => saveOnlyOriginal(onlyOriginal), [onlyOriginal]);

  const showToast = useCallback((t: string) => {
    setToast(t);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const touch = (s: Song, patch: Partial<Song>): Song => ({ ...s, ...patch, updatedAt: Date.now() });

  /** Pesca con la serata `n` (già aggiornata con l'ultima canzone vista, se serve). */
  const doDraw = (list: Song[], n: NightState) => {
    const num = n.draws + 1;
    const r = draw(list, { people, moods, onlyOriginal, serata: n.serata, seen: seenIds(n) }, num, cur);
    setScreen('draw');
    if (!r) {
      setPhase('empty');
      setNight(n);
      return;
    }
    setCur(r.song.id);
    setIsOld(r.isOld);
    setPhase('card');
    setNight({ ...n, draws: num });
  };

  const startDraw = () => doDraw(songs, night);

  const sing = () => {
    if (!cur) return;
    setSongs(songs.map((s) => (s.id === cur ? touch(s, { lastSung: today(), score: s.score + 1 }) : s)));
    setNight((x) => markSeen(x, cur));
    setPhase('done');
  };

  const skip = () => {
    if (!cur) return;
    const next = songs.map((s) => (s.id === cur ? touch(s, { score: s.score - 1 }) : s));
    setSongs(next);
    doDraw(next, markSeen(night, cur));
  };

  const addSong = (song: Song) => {
    setSongs((list) => [...list, { ...song, updatedAt: Date.now() }]);
    setFocusId(song.id);
    setScreen('list');
    showToast(`Aggiunta: ${song.title}`);
  };

  const editSong = (song: Song) => {
    setSongs((list) => list.map((s) => (s.id === song.id ? { ...song, updatedAt: Date.now() } : s)));
    setFocusId(song.id);
    setScreen('list');
    showToast(`Modificata: ${song.title}`);
  };

  const saveCode = (c: string) => {
    if (c === code) {
      runSync();
      return;
    }
    storeCode(c);
    // Chiave nuova: finché il server non dice di che gruppo è, nessuna canzone
    // (così le canzoni di un gruppo non finiscono mai in un altro).
    saveGroup(null);
    setGroup(null);
    setSongs([]);
    setNight(loadNight(null));
    setCur(null);
    syncedSig.current = null;
    setCode(c);
    setSyncStatus(c ? 'syncing' : 'off');
    showToast(c ? 'Chiave salvata' : 'Chiave tolta');
  };

  const current = songs.find((s) => s.id === cur) ?? null;
  const editing = songs.find((s) => s.id === editId) ?? null;

  return (
    <div className="app">
      <div className="blob blob--1" aria-hidden="true" />
      <div className="blob blob--2" aria-hidden="true" />

      {screen === 'home' && (
        <Home
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'night' ? 'day' : 'night'))}
          syncStatus={syncStatus}
          onSync={() => setScreen('sync')}
          songs={songs}
          hasGroup={!!group}
          members={members}
          people={people}
          onPeople={setPeople}
          moods={moods}
          onMoods={setMoods}
          onlyOriginal={onlyOriginal}
          onOnlyOriginal={setOnlyOriginal}
          onDraw={startDraw}
          onList={() => setScreen('list')}
          onAdd={() => setScreen('add')}
        />
      )}

      {screen === 'draw' && (
        <Draw
          song={current}
          phase={phase}
          isOld={isOld}
          draws={night.draws}
          serata={night.serata}
          onToggleSerata={() => {
            const on = !night.serata;
            setNight((x) => ({ ...x, serata: on, serataAt: Date.now() }));
            showToast(on ? 'Stasera niente ripetizioni' : 'Ripetizioni permesse');
          }}
          onSing={sing}
          onSkip={skip}
          onNext={startDraw}
          onRestart={() => doDraw(songs, restartNight(night))}
          onHome={() => setScreen('home')}
        />
      )}

      {screen === 'list' && (
        <SongList
          songs={songs}
          members={members}
          saved={listView}
          focusId={focusId}
          onBack={() => {
            listView.current = null;
            setFocusId(null);
            setScreen('home');
          }}
          onAdd={() => setScreen('add')}
          onEdit={(id) => {
            setEditId(id);
            setFocusId(id);
            setScreen('edit');
          }}
        />
      )}

      {screen === 'edit' && editing && (
        <AddSong
          key={editing.id}
          initial={editing}
          members={members}
          defaultPeople={people}
          onBack={() => setScreen('list')}
          onSave={editSong}
        />
      )}

      {screen === 'add' && (
        <AddSong
          members={members}
          defaultPeople={people}
          onBack={() => setScreen(listView.current ? 'list' : 'home')}
          onSave={addSong}
        />
      )}

      {screen === 'sync' && (
        <SyncSettings
          code={code}
          group={group}
          status={syncStatus}
          lastSync={lastSync}
          detail={syncDetail}
          onSaveCode={saveCode}
          onSyncNow={runSync}
          onBack={() => setScreen('home')}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
