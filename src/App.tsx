import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { draw } from './lib/draw';
import { today } from './lib/format';
import { mergeSongs } from './lib/merge';
import {
  addSung,
  removeSung,
  closeLive,
  pastNights,
  removeNight,
  laterIds,
  markSeen,
  mergeNight,
  nextIds,
  setNext,
  nightSignature,
  nightSyncSignature,
  restartNight,
  seenIds,
  setLater,
  startLive,
  type NightState,
} from './lib/night';
import { FAMILY_GROUP_ID, type GroupInfo } from './lib/group';
import {
  hasOldSongs,
  freshNight,
  loadMe,
  loadNight,
  loadOnlyOriginal,
  loadSongs,
  loadSimple,
  loadTheme,
  loadTourSeen,
  saveMe,
  saveSimple,
  saveNight,
  saveOnlyOriginal,
  saveSongs,
  saveTheme,
  saveTourSeen,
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
import { HelpContext, Tour, availableSteps } from './components/Tour';
import { TOURS, type TourPage } from './lib/tour';
import type { TourStep } from './lib/tour';
import { Home } from './screens/Home';
import { NightScreen } from './screens/Night';
import { Draw, type DrawPhase } from './screens/Draw';
import { SongList, type ListView } from './screens/SongList';
import { AddSong } from './screens/AddSong';
import { SyncSettings } from './screens/SyncSettings';
import { CreateFamily } from './screens/CreateFamily';
import { AddSungSheet, CloseSheet, NightDetail, Profile, StartSheet } from './screens/Profile';

/** Id del componente che può eliminare serate e canzoni cantate. */
const ADMIN_ID = 'ester';

type Screen = 'home' | 'serata' | 'draw' | 'list' | 'add' | 'edit' | 'sync' | 'family';

/** Pannelli sopra la home: profilo, dettaglio di una serata, fogli Inizia/Chiudi serata. */
type Overlay = 'profile' | 'detail' | 'start' | 'close' | 'addsung';

/**
 * Dove si è: le schermate aperte una sopra l'altra a partire dalla home (vuoto = home) e i pannelli.
 * Ogni passo è una voce nella cronologia del browser (history.pushState), così la freccia indietro
 * di Android torna alla schermata di prima invece di uscire dall'app. I pulsanti ← fanno history.back().
 */
type Nav = { stack: Screen[]; ov: Overlay[] };
const HOME: Nav = { stack: [], ov: [] };
const navOf = (state: unknown): Nav => {
  const n = state as Partial<Nav> | null;
  return { stack: Array.isArray(n?.stack) ? n.stack : [], ov: Array.isArray(n?.ov) ? n.ov : [] };
};

/** Una canzone messa da parte torna in pesca da questa pescata in poi (una canzone in mezzo). */
const LATER_GAP = 2;
/** Quanti pixel di swipe servono per aprire/chiudere il profilo. */
const SWIPE_OPEN = 80;

/** Ogni quanto ricontrollare le novità dall'altro telefono, con l'app aperta. */
const POLL_MS = 60_000;
/** Attesa dopo una modifica prima di sincronizzare: i tocchi ravvicinati diventano un solo salvataggio. */
const SYNC_DELAY_MS = 5_000;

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
  const [simple, setSimple] = useState(loadSimple);
  const [group, setGroup] = useState<GroupInfo | null>(initialGroup);
  const groupId = group?.id ?? null;
  const members = group?.members ?? [];
  setMembers(members); // per i testi "chi canta" (personName, whoText)
  /** Tutte le canzoni salvate, comprese quelle eliminate ("lapidi", servono alla sync). */
  const [allSongs, setSongs] = useState<Song[]>(() => loadSongs(groupId));
  /** Le canzoni da mostrare e pescare. */
  const songs = useMemo(() => allSongs.filter((s) => !s.removed), [allSongs]);
  const [night, setNight] = useState(() => loadNight(groupId));
  const [screen, setScreen] = useState<Screen>('home');
  const [people, setPeople] = useState<PersonId[]>(() => defaultPeople(members));
  const [moods, setMoods] = useState<MoodId[]>([]);
  const [onlyOriginal, setOnlyOriginal] = useState(loadOnlyOriginal);
  const [cur, setCur] = useState<string | null>(null);
  const [isOld, setIsOld] = useState(false);
  const [isLater, setIsLater] = useState(false);
  const [me, setMe] = useState<string | null>(loadMe);
  const [ov, setOv] = useState<Overlay[]>([]);
  const nav = useRef<Nav>(HOME);
  const [detailId, setDetailId] = useState<string | null>(null);
  /** Swipe del profilo: di quanti pixel è trascinato (verso destra per aprire, verso sinistra per chiudere). */
  const [pull, setPull] = useState(0);
  const pullRef = useRef(0);
  pullRef.current = pull;
  const swipe = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  /** Il profilo è entrato trascinandolo (niente animazione d'ingresso). */
  const pulledIn = useRef(false);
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
  const songsRef = useRef(allSongs);
  songsRef.current = allSongs;
  const nightRef = useRef(night);
  nightRef.current = night;
  const groupRef = useRef(group);
  groupRef.current = group;
  const codeRef = useRef(code);
  codeRef.current = code;
  /** Firma di tutto ciò che si sincronizza: canzoni + serata. */
  const fullSig = (list: Song[], n: NightState) => `${signature(list)}#${nightSyncSignature(n)}`;
  const syncedSig = useRef<string | null>(null);
  const inFlight = useRef(false);
  /** Una modifica arrivata mentre la sync era in viaggio: si rifà subito dopo (prima aspettava un minuto). */
  const again = useRef(false);
  const runSyncRef = useRef<() => void>(() => {});

  const runSync = useCallback(async () => {
    if (!code) return;
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    setSyncStatus('syncing');
    const r = await syncAll(songsRef.current, nightRef.current, code);
    inFlight.current = false;
    if (again.current) {
      again.current = false;
      window.setTimeout(() => runSyncRef.current(), 300);
    }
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
      setNight(serverNight ? freshNight(mergeNight(loadNight(g.id), serverNight)) : loadNight(g.id));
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
        const merged = freshNight(mergeNight(local, serverNight));
        return nightSignature(merged) === nightSignature(local) ? local : merged;
      });
    }
  }, [code]);

  runSyncRef.current = runSync;

  // Dopo ogni modifica locale: sync, con qualche secondo di attesa per raggruppare i tocchi
  // (ogni salvataggio sul Blob conta nel limite gratuito di Vercel).
  useEffect(() => {
    if (!code || fullSig(allSongs, night) === syncedSig.current) return;
    const t = window.setTimeout(runSync, SYNC_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [allSongs, night, code, runSync]);

  // All'apertura, quando torna la rete, quando si torna sull'app, e ogni minuto.
  useEffect(() => {
    if (!code) return;
    runSync();
    // Tornando sull'app: sync. Uscendo: sync solo se c'è una modifica ancora in attesa.
    const onVisible = () => {
      if (document.visibilityState === 'visible') runSync();
      else if (fullSig(songsRef.current, nightRef.current) !== syncedSig.current) runSync();
    };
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
  useEffect(() => {
    if (simple) document.documentElement.dataset.simple = '1';
    else delete document.documentElement.dataset.simple;
    saveSimple(simple);
  }, [simple]);
  // Si salva solo dentro un gruppo: senza chiave non c'è niente da salvare.
  useEffect(() => {
    if (groupId) saveSongs(groupId, allSongs);
  }, [groupId, allSongs]);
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
  useEffect(() => saveMe(me), [me]);
  // Serata che passa il mezzogiorno con l'app aperta: si chiude da sola (vedi expireLive).
  useEffect(() => {
    const tick = () =>
      setNight((n) => {
        const f = freshNight(n);
        return nightSignature(f) === nightSignature(n) ? n : f;
      });
    const iv = window.setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  // ---- navigazione e freccia indietro ----
  /** Mostra la posizione `n` (senza toccare la cronologia). */
  const apply = (n: Nav) => {
    nav.current = n;
    setScreen(n.stack[n.stack.length - 1] ?? 'home');
    setOv(n.ov);
    setPull(0);
    if (!n.stack.length) {
      // Tornando in home la lista riparte da capo.
      listView.current = null;
      setFocusId(null);
    }
  };
  useEffect(() => {
    // Dopo un ricaricamento si riparte dalla home.
    if (window.history.state) window.history.replaceState(null, '');
    const onPop = (e: PopStateEvent) => apply(navOf(e.state));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pushNav = (n: Nav) => {
    window.history.pushState(n, '');
    apply(n);
  };
  /** Apre una schermata sopra quella attuale. */
  const go = (scr: Screen) => pushNav({ stack: [...nav.current.stack, scr], ov: [] });
  /** Sostituisce la schermata attuale (senza aggiungere un passo indietro). */
  const replaceTop = (scr: Screen) => {
    const n = { stack: [...nav.current.stack.slice(0, -1), scr], ov: [] };
    window.history.replaceState(n, '');
    apply(n);
  };
  /** Indietro di un passo, come la freccia di Android. */
  const back = () => {
    if (nav.current.stack.length || nav.current.ov.length) window.history.back();
    else apply(HOME);
  };
  const pushOv = (o: Overlay) => pushNav({ stack: nav.current.stack, ov: [...nav.current.ov, o] });
  /** Torna in home togliendo dalla cronologia tutti i passi fatti da lì. */
  const goHome = () => {
    const depth = nav.current.stack.length + nav.current.ov.length;
    if (depth) window.history.go(-depth);
    else apply(HOME);
  };
  /** Pesca dalla home: si pesca solo in serata, senza serata in corso prima la si inizia. */
  const openDraw = () => (night.live ? go('serata') : pushOv('start'));
  const popOv = back;
  const top = ov[ov.length - 1];
  const profileOpen = ov.includes('profile');

  /** Gestori di swipe orizzontale: dir 1 = verso destra (apre), -1 = verso sinistra (chiude). */
  const swipeHandlers = (dir: 1 | -1, done: () => void): React.HTMLAttributes<HTMLElement> => ({
    onPointerDown: (e) => {
      swipe.current = { x: e.clientX, y: e.clientY, on: false };
      swiped.current = false;
    },
    onPointerMove: (e) => {
      const sw = swipe.current;
      if (!sw) return;
      const dx = e.clientX - sw.x;
      if (!sw.on && dx * dir > 14 && Math.abs(dx) > Math.abs(e.clientY - sw.y) * 1.5) {
        sw.on = true;
        // Il dito resta "nostro" anche se esce dal bottone o dalla bolla su cui era partito.
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* niente */
        }
      }
      if (sw.on) setPull(dir === 1 ? Math.max(0, dx) : Math.min(0, dx));
    },
    onPointerUp: () => {
      const sw = swipe.current;
      swipe.current = null;
      if (!sw?.on) return;
      swiped.current = true; // il "click" che segue lo swipe non deve premere niente
      const far = Math.abs(pullRef.current) > SWIPE_OPEN;
      setPull(0);
      if (far) done();
    },
    onPointerCancel: () => {
      // Se il browser si riprende il gesto a metà, vale comunque quanto si era già trascinato.
      const sw = swipe.current;
      swipe.current = null;
      const far = !!sw?.on && Math.abs(pullRef.current) > SWIPE_OPEN;
      setPull(0);
      if (far) done();
    },
    onClickCapture: (e) => {
      if (swiped.current) {
        swiped.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
  });

  const showToast = useCallback((t: string) => {
    setToast(t);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const touch = (s: Song, patch: Partial<Song>): Song => ({ ...s, ...patch, updatedAt: Date.now() });

  /** Pesca con la serata `n` (già aggiornata con l'ultima canzone vista, se serve). */
  const doDraw = (list: Song[], n: NightState) => {
    const num = n.draws + 1;
    // Le canzoni "per dopo" non escono in pesca: stanno nella lista di "Stasera" (decisione di Ester).
    const seen = [...new Set([...seenIds(n), ...laterIds(n)])];
    const r = draw(list, { people, moods, onlyOriginal, serata: n.serata, seen }, num, cur);
    if (nav.current.stack[nav.current.stack.length - 1] !== 'draw') go('draw');
    if (!r) {
      setPhase('empty');
      setNight(n);
      return;
    }
    setCur(r.song.id);
    setIsOld(r.isOld);
    setIsLater(!!r.isLater);
    setPhase('card');
    setNight({ ...n, draws: num });
  };

  const startDraw = () => doDraw(songs, night);

  const sing = () => {
    if (!cur) return;
    const song = allSongs.find((s) => s.id === cur);
    setSongs((list) => list.map((s) => (s.id === cur ? touch(s, { lastSung: today(), score: s.score + 1 }) : s)));
    const now = Date.now();
    setNight((x) => {
      const seen = markSeen(x, cur, now);
      return song
        ? addSung(seen, { id: cur, at: now, who: people, title: song.title, artist: song.artist, key: song.key })
        : seen;
    });
    setPhase('done');
  };

  const skip = () => {
    if (!cur) return;
    const lower = (list: Song[]) => list.map((s) => (s.id === cur ? touch(s, { score: s.score - 1 }) : s));
    setSongs(lower);
    doDraw(lower(songs), markSeen(night, cur));
  };

  const later = () => {
    if (!cur) return;
    if (!night.live) {
      showToast('Inizia una serata per mettere da parte le canzoni');
      return;
    }
    showToast('Per dopo: scrivetela quando passa il DJ');
    doDraw(songs, setLater(night, cur, true, night.draws));
  };

  /** ⭐ dalla lista: in serata "la cantiamo quella?" (per dopo); senza serata "la prossima volta facciamo questa?". */
  const toggleLaterFromList = (id: string) => {
    if (!night.live) {
      const on = !nextIds(night).includes(id);
      setNight((n) => setNext(n, id, on));
      showToast(on ? 'Segnata per la prossima serata' : 'Tolta da quelle per la prossima serata');
      return;
    }
    const on = !laterIds(night).includes(id);
    setNight((n) => setLater(n, id, on, n.draws - LATER_GAP));
    showToast(on ? 'Messa per dopo: la trovi in «Stasera»' : 'Tolta da quelle per dopo');
  };

  const startNightWith = (info: { locale: string; paese: string; dj: string }) => {
    setNight((n) => startLive(n, info));
    // Il foglio lascia il posto alla pesca della serata (indietro → home).
    const n: Nav = { stack: [...nav.current.stack.filter((x) => x !== 'serata'), 'serata'], ov: [] };
    window.history.replaceState(n, '');
    apply(n);
    showToast('Serata iniziata: buon divertimento!');
  };

  const closeNight = () => {
    setNight((n) => closeLive(n));
    goHome();
    showToast('Serata salvata nel profilo');
  };

  /** Canzone cantata senza pescarla, segnata a mano dal dettaglio di stasera: vale come «La canto». */
  const markSungByHand = (id: string, who: PersonId[]) => {
    const song = songs.find((s) => s.id === id);
    if (!song || !night.live) return;
    setSongs((list) => list.map((s) => (s.id === id ? touch(s, { lastSung: today(), score: s.score + 1 }) : s)));
    const now = Date.now();
    setNight((x) => addSung(markSeen(x, id, now), { id, at: now, who, title: song.title, artist: song.artist, key: song.key }));
    showToast(`«${song.title}» segnata tra le cantate`);
  };
  const addSungByHand = (id: string, who: PersonId[]) => {
    markSungByHand(id, who);
    popOv();
  };
  /** Dal foglio "Avete cantato…": una canzone che si vuole cantare più tardi (non ancora chiesta al DJ). */
  const addLaterByHand = (id: string) => {
    const song = songs.find((s) => s.id === id);
    if (!song || !night.live) return;
    setNight((n) => setLater(n, id, true, n.draws - LATER_GAP));
    popOv();
    showToast(`«${song.title}» messa per dopo`);
  };

  const openDetail = (id: string) => {
    setDetailId(id);
    pushOv('detail');
  };

  const addSong = (song: Song) => {
    setSongs((list) => [...list, { ...song, updatedAt: Date.now() }]);
    setFocusId(song.id);
    // Da "Le canzoni" si torna alla lista; dalla home la lista prende il posto di "Nuova canzone".
    if (nav.current.stack[nav.current.stack.length - 2] === 'list') back();
    else replaceTop('list');
    showToast(`Aggiunta: ${song.title}`);
  };

  const editSong = (song: Song) => {
    setSongs((list) => list.map((s) => (s.id === song.id ? { ...s, ...song, updatedAt: Date.now() } : s)));
    setFocusId(song.id);
    back();
    showToast(`Modificata: ${song.title}`);
  };

  /** Elimina una canzone per tutto il gruppo: resta come "lapide" (vedi mergeSongs) e sparisce anche dalle stelle. */
  const deleteSong = (song: Song) => {
    setSongs((list) => list.map((s) => (s.id === song.id ? touch(s, { removed: Date.now() }) : s)));
    setNight((n) => {
      let x = n;
      if (laterIds(x).includes(song.id)) x = setLater(x, song.id, false, x.draws);
      if (nextIds(x).includes(song.id)) x = setNext(x, song.id, false);
      return x;
    });
    setEditId(null);
    setFocusId(null);
    back();
    showToast(`Eliminata: ${song.title}`);
  };

  /** Dall'avviso "c'è già": apre la canzone che è già in lista al posto del modulo. */
  const openExisting = (id: string) => {
    setEditId(id);
    setFocusId(id);
    replaceTop('edit');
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

  const current = allSongs.find((s) => s.id === cur) ?? null;
  const editing = songs.find((s) => s.id === editId) ?? null;
  /** Chi può togliere canzoni cantate ed eliminare serate: solo Ester (scelta in «Chi sei?» del Profilo). */
  const isAdmin = me === ADMIN_ID;
  /** Eliminare canzoni dalla lista: solo Ester; nelle altre famiglie (dove Ester non c'è) chiunque. */
  const canDeleteSongs = isAdmin || !members.some((m) => m.id === ADMIN_ID);
  // La canzone aperta in Modifica è stata eliminata da un altro telefono: si torna indietro.
  useEffect(() => {
    if (screen !== 'edit' || !editId || editing) return;
    setEditId(null);
    back();
    showToast('Questa canzone è stata eliminata');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, editId, editing]);

  // ---- guida: parte da sola la prima volta in ogni pagina, poi dal bottone «?» ----
  const tourPage: TourPage | null =
    top === 'start' || top === 'close' || top === 'addsung'
      ? top
      : top === 'detail'
        ? 'detail'
        : top === 'profile'
          ? 'profile'
          : screen === 'home'
            ? 'home'
            : screen === 'serata'
              ? night.live
                ? 'serata'
                : null
              : screen === 'draw'
                ? phase === 'card' && current
                  ? 'draw'
                  : null
                : screen === 'list'
                  ? 'list'
                  : screen === 'add' || screen === 'edit'
                    ? 'song'
                    : screen === 'sync'
                      ? 'sync'
                      : screen === 'family'
                        ? 'family'
                        : null;
  const [tour, setTour] = useState<{ page: TourPage; steps: TourStep[] } | null>(null);
  const [tourSeen, setTourSeen] = useState<string[]>(loadTourSeen);
  const startTour = useCallback((page: TourPage) => {
    const steps = availableSteps(page, TOURS[page]);
    if (!steps.length) return false;
    setTour({ page, steps });
    return true;
  }, []);
  useEffect(() => {
    setTour((t) => (t && t.page === tourPage ? t : null));
    if (!tourPage || tourSeen.includes(tourPage)) return;
    // Aspetto che la pagina sia entrata (i pannelli scorrono dentro).
    const t = window.setTimeout(() => {
      if (startTour(tourPage)) {
        const seen = [...tourSeen, tourPage];
        setTourSeen(seen);
        saveTourSeen(seen);
      }
    }, 550);
    return () => window.clearTimeout(t);
  }, [tourPage, tourSeen, startTour]);
  const resetTour = () => {
    setTourSeen([]);
    saveTourSeen([]);
    showToast('La guida ripartirà in ogni pagina');
  };

  return (
    <HelpContext.Provider value={tourPage ? () => startTour(tourPage) : null}>
    <div className="app">
      <div className="blob blob--1" aria-hidden="true" />
      <div className="blob blob--2" aria-hidden="true" />

      {screen === 'home' && (
        <Home
          syncStatus={syncStatus}
          onSync={() => go('sync')}
          songCount={songs.length}
          hasGroup={!!group}
          onDraw={openDraw}
          onList={() => go('list')}
          me={members.find((m) => m.id === me) ?? null}
          onProfile={() => {
            pulledIn.current = false;
            pushOv('profile');
          }}
          live={night.live ?? null}
          laterCount={laterIds(night).length}
          nextCount={nextIds(night).length}
          swipe={
            ov.length
              ? undefined
              : swipeHandlers(1, () => {
                  pulledIn.current = true;
                  pushOv('profile');
                })
          }
        />
      )}

      {screen === 'serata' && (
        <NightScreen
          songs={songs}
          members={members}
          people={people}
          onPeople={setPeople}
          moods={moods}
          onMoods={setMoods}
          onlyOriginal={onlyOriginal}
          onOnlyOriginal={setOnlyOriginal}
          live={night.live ?? null}
          laterCount={laterIds(night).length}
          onDraw={startDraw}
          onTonight={() => night.live && openDetail(night.live.id)}
          onStartNight={() => pushOv('start')}
          onCloseNight={() => pushOv('close')}
          onBack={back}
        />
      )}

      {screen === 'draw' && (
        <Draw
          song={current}
          phase={phase}
          isOld={isOld}
          isLater={isLater}
          liveLocale={night.live ? night.live.locale : null}
          draws={night.draws}
          serata={night.serata}
          onToggleSerata={() => {
            const on = !night.serata;
            setNight((x) => ({ ...x, serata: on, serataAt: Date.now() }));
            showToast(on ? 'Stasera niente ripetizioni' : 'Ripetizioni permesse');
          }}
          onSing={sing}
          onSkip={skip}
          onLater={later}
          onNext={startDraw}
          onRestart={() => doDraw(songs, restartNight(night))}
          onHome={back}
        />
      )}

      {screen === 'list' && (
        <SongList
          songs={songs}
          members={members}
          saved={listView}
          focusId={focusId}
          onBack={back}
          onAdd={() => go('add')}
          later={night.live ? laterIds(night) : nextIds(night)}
          onLater={toggleLaterFromList}
          starHint={
            night.live
              ? 'Tocca la stella per metterla per dopo (da scrivere quando passa il DJ)'
              : 'Tocca la stella per sceglierla per la prossima serata'
          }
          onEdit={(id) => {
            setEditId(id);
            setFocusId(id);
            go('edit');
          }}
        />
      )}

      {screen === 'edit' && editing && (
        <AddSong
          key={editing.id}
          initial={editing}
          songs={songs}
          onOpenExisting={openExisting}
          onDelete={canDeleteSongs ? () => deleteSong(editing) : undefined}
          members={members}
          defaultPeople={people}
          onBack={back}
          onSave={editSong}
        />
      )}

      {screen === 'add' && (
        <AddSong
          songs={songs}
          onOpenExisting={openExisting}
          members={members}
          defaultPeople={people}
          onBack={back}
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
          onCreateFamily={() => go('family')}
          onBack={back}
        />
      )}

      {screen === 'family' && (
        <CreateFamily
          onBack={back}
          onCreated={(c, g) => {
            saveCode(c);
            setMe(g.members[0]?.id ?? null);
            back(); // torna a "Chiave di famiglia", che mostra il gruppo nuovo appena sincronizzato
            showToast(`Famiglia «${g.name}» creata!`);
          }}
        />
      )}

      {(profileOpen || pull > 0) && (
        <div
          className={`panel panel--left${profileOpen && !pulledIn.current && pull === 0 ? ' panel--in-left' : ''}`}
          style={{
            transform: profileOpen ? `translateX(${Math.min(0, pull)}px)` : `translateX(calc(-100% + ${pull}px))`,
            transition: swipe.current?.on ? 'none' : undefined,
          }}
          aria-hidden={!profileOpen}
          {...(top === 'profile' ? swipeHandlers(-1, popOv) : {})}
        >
          <Profile
            group={group}
            members={members}
            me={me}
            onMe={setMe}
            live={night.live ?? null}
            history={pastNights(night)}
            onOpen={openDetail}
            onBack={popOv}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'night' ? 'day' : 'night'))}
            syncStatus={syncStatus}
            onSync={() => go('sync')}
            simple={simple}
            onSimple={setSimple}
            onResetTour={resetTour}
          />
        </div>
      )}

      {ov.includes('detail') &&
        (() => {
          const live = night.live && night.live.id === detailId ? night.live : null;
          const n = live ?? pastNights(night).find((x) => x.id === detailId);
          if (!n) return null;
          return (
            <div className="panel panel--right panel--in-right">
              <NightDetail
                night={n}
                live={!!live}
                members={members}
                allSongs={songs}
                onBack={popOv}
                onAddSung={live ? () => pushOv('addsung') : undefined}
                later={
                  live ? laterIds(night).map((id) => songs.find((s) => s.id === id)).filter((s): s is Song => !!s) : []
                }
                onSungLater={(id) => markSungByHand(id, people)}
                onUnlater={(id) => {
                  setNight((x) => setLater(x, id, false, x.draws));
                  showToast('Tolta da quelle per dopo');
                }}
                // Togliere canzoni cantate ed eliminare serate: solo Ester (decisione di Ester, 2026-12-06).
                onRemove={
                  isAdmin
                    ? (key) => {
                        setNight((x) => removeSung(x, n.id, key));
                        showToast('Tolta dalla serata');
                      }
                    : undefined
                }
                onDelete={
                  isAdmin && !live
                    ? () => {
                        setNight((x) => removeNight(x, n.id));
                        popOv();
                        showToast('Serata eliminata');
                      }
                    : undefined
                }
              />
            </div>
          );
        })()}

      {top === 'start' && <StartSheet history={pastNights(night)} nextCount={nextIds(night).length} onStart={startNightWith} onCancel={popOv} />}
      {top === 'addsung' && night.live && (
        <AddSungSheet
          songs={songs}
          members={members}
          who={people}
          later={laterIds(night)}
          onAdd={addSungByHand}
          onLater={addLaterByHand}
          onCancel={popOv}
        />
      )}
      {top === 'close' && night.live && <CloseSheet live={night.live} onClose={closeNight} onCancel={popOv} />}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {tour && <Tour key={tour.page} page={tour.page} steps={tour.steps} onClose={() => setTour(null)} />}
    </div>
    </HelpContext.Provider>
  );
}
