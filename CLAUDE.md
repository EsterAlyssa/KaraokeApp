# KaraokeApp — memoria del progetto

> Questo file è la memoria condivisa del progetto. Claude lo legge automaticamente
> all'inizio di ogni sessione aperta in questa cartella.
> **Regola:** ogni volta che si prende una decisione nuova (design, funzionalità,
> tecnologia), aggiornare questo file nella stessa sessione, così resta sempre attuale.

## Come resta aggiornata questa memoria
La fonte unica è questo file su GitHub (`EsterAlyssa/KaraokeApp`, branch `main`).
Ci si lavora da più posti: il computer (Claude Code / Cowork sulla cartella
`C:\Users\eadin\Desktop\KaraokeApp`) e il telefono (Claude Code sul web, che clona
il repository) anche quando il computer è spento.

- **All'inizio di ogni sessione:** `git pull` per prendere le modifiche fatte altrove.
- **Dopo ogni modifica a questo file** (o al codice): commit e **push subito**, nella
  stessa sessione. Una modifica non pushata non esiste per gli altri dispositivi.
- Non tenere decisioni in memorie separate (note del progetto, memorie locali):
  vanno scritte qui.
- In caso di conflitto con una modifica fatta da un altro dispositivo: unire le due
  versioni tenendo entrambe le decisioni, non sovrascrivere.

## Cos'è
Una PWA (web app installabile sul telefono) per le serate karaoke in casa di
**Ester e la mamma**. L'app "pesca" la prossima canzone da cantare tenendo conto
di chi canta, dell'atmosfera e di cosa si è cantato di recente.

- Lingua dell'interfaccia: **italiano**.
- Repository: https://github.com/EsterAlyssa/KaraokeApp (branch `main`).

## Dove stanno le cose
| Cosa | Dove |
|---|---|
| Mockup interattivo (canvas Design) | https://claude.ai/artifact/MRqQUyhtPGPqzRv4C3xhd5 — prima fila `Main.dc.html`/`Notte.dc.html` (prima versione, 390×844); seconda fila "L'app com'è oggi" (`Serata*.dc.html`, colori Material veri; **allineata al codice il 2026-12-06**: home minimal, pesca solo in serata con i filtri, La scrivo/Dopo, profilo con impostazioni e versione semplice, stella per la prossima serata); terza fila `Semplice*.dc.html` = prima idea di versione semplice, superata |
| Tema colori Material (export Material Theme Builder, seed `#A8EBF1`) | `design/material-theme.json` |
| Token colore per Penpot (palette tonali + schemi) | `design/penpot-tokens.json` |
| Canzoni originali (fonte dell'import) | Notion › Karaoke › *Con mamma*, *Mie*, *Solo mamma*, *Di gruppo*, *Vale* + liste vecchie incollate da Ester (duetti con la mamma, solo sue, "Mamma", "Papà"): tutto in `scripts/notion-import.mjs`. |
| App online (Vercel) | progetto `karaoke-di-casa` nel team *esteralyssas-projects*, collegato a GitHub: **ogni push su `main` pubblica da solo** |

Il mockup è il riferimento per l'aspetto; il comportamento vero ora sta nel codice.

## Codice
Stack: **Vite + React + TypeScript**, PWA con `vite-plugin-pwa` (offline + installabile),
font inclusi con `@fontsource` (Atkinson Hyperlegible per il testo, Lora per i titoli).

```
design/                 tema Material e token Penpot (fonte dei colori)
scripts/gen-theme.mjs   design/material-theme.json -> src/styles/theme.css  (npm run theme)
scripts/notion-import.mjs  liste Notion -> src/data/seed.json             (npm run seed)
public/                 favicon.svg + icone PWA generate (npm run icons)
api/sync.ts             funzione Vercel POST /api/sync (trova il gruppo della chiave, unisce e salva)
api/family.ts           funzione Vercel POST /api/family ("Crea la tua famiglia": crea un gruppo nuovo)
api/_store.ts           dove si salvano i documenti: Upstash Redis se collegato, altrimenti Vercel Blob
api/_groups.ts          lettura di karaoke/groups.json, impronta della chiave (usati da sync e family)
scripts/group-hash.mjs  impronta di una chiave per groups.json            (npm run group-hash -- "chiave")
src/lib/                types, group (gruppo di famiglia), people (chi canta: regole, conversione dal formato vecchio),
                        format, draw (pesca), storage,
                        merge (unione canzoni) e night (serata + sua unione), usati da app e server,
                        sync (chiamate a /api/sync)
src/screens/            Home (Pesca + Le canzoni), Night (pesca in serata: filtri), Draw (schede), SongList, AddSong, SyncSettings, CreateFamily,
                        Profile (profilo, dettaglio serata, fogli Inizia/Chiudi serata)
src/components/         Icon, Chip, TopBar, Tour (guida)
src/styles/             theme.css (GENERATO, non toccare) + app.css
```

Comandi: `npm install`, `npm run dev` (http://localhost:5173), `npm run build`.

- **Colori:** mai a mano in `theme.css`. Si cambia `design/material-theme.json` e si lancia
  `npm run theme`. Le sfumature (vetro, ombre, sfondi) sono derivate in `app.css` con `color-mix`.
- **Dati:** salvati sul telefono in localStorage **per gruppo**: `karaoke.songs.<idGruppo>.v1` e
  `karaoke.serata.<idGruppo>.v1` (le chiavi vecchie senza gruppo, `karaoke.songs.v1`/`karaoke.serata.v1`,
  valgono per il gruppo `famiglia` e si leggono solo se manca quella nuova). **Senza chiave di famiglia non
  si vede nessuna canzone.** Il seed `src/data/seed.json` vale solo per il gruppo `famiglia`; gli altri
  gruppi partono vuoti e prendono le canzoni dal server. Dopo la prima sync l'app funziona offline.
- **Gruppo di famiglia** (`src/lib/group.ts`): la chiave di famiglia identifica un gruppo con un **id**.
  Canzoni (e quindi tonalità) e serata sono **del gruppo**: due persone di gruppi diversi possono cantare
  la stessa canzone in tonalità diverse senza pestarsi i piedi.
  - Server: `karaoke/groups.json` nel Blob = `{ groups: [{ id, name, codeHash, folder?, members }] }`.
    `codeHash` = SHA-256 della chiave normalizzata (la chiave non è mai salvata in chiaro);
    `folder` = cartella del Blob con `state.json` (canzoni + serata) del gruppo (di base `karaoke/groups/<id>`).
  - Il gruppo **`famiglia`** lo crea il server da solo la prima volta che arriva la chiave `FAMILY_CODE`,
    con `folder: "karaoke"` (i file di prima, nessuna migrazione) e i 4 componenti di base. Se Ester
    cambia `FAMILY_CODE` su Vercel, il server aggiorna l'impronta del gruppo famiglia.
  - `members` = **i nomi nelle bolle della home** (`[{ id, name, ini?, solo? }]`, es. `solo: "da sola"`).
    Per ora si cambiano **a mano** nel file `karaoke/groups.json` (dal pannello Blob di Vercel); niente
    pagine di gestione. Gli `id` dei componenti sono quelli usati in `people`/`solo` delle canzoni.
  - **Crea la tua famiglia** (2026-12-12, richiesta di Ester): da *Chiave di famiglia* (solo se il telefono non ha
    ancora un gruppo) → schermata `CreateFamily`: nome della famiglia, chiave (almeno 6 caratteri, con occhietto),
    componenti (da 1 a 10 nomi, il primo = "chi sono io"). `POST /api/family` crea il gruppo in `groups.json`
    (id = nome + 4 caratteri a caso, es. `famiglia-rossi-9lq3`; id dei componenti = nome senza accenti), rifiuta
    una chiave già usata (anche `FAMILY_CODE`) e nomi doppi. La famiglia nuova parte **senza canzoni**.
    Variabili facoltative su Vercel: **`INVITE_CODE`** (se c'è, serve il codice d'invito: il campo compare
    nell'app solo quando il server lo chiede) e **`NOTIFY_URL`** (argomento ntfy, es. `https://ntfy.sh/<nome
    segreto>`: a ogni famiglia nuova arriva una notifica sull'app ntfy di Ester con nome e numero di persone,
    mai la chiave). Gestire i componenti dopo: ancora a mano in `groups.json`.
  - Nuovo gruppo a mano: `npm run group-hash -- "chiave"` e aggiungere `{ id, name, codeHash, members }`.
  - Telefono: il gruppo detto dal server è in `karaoke.group.v1` (serve offline). Cambiando chiave, le
    canzoni spariscono finché il server non dice di che gruppo è (così non finiscono in un altro gruppo);
    chiave sbagliata → nessuna canzone. I telefoni già in uso prima dei gruppi (chiave + canzoni vecchie)
    partono come gruppo `famiglia` anche senza rete.
- **Aggiungere canzoni al seed** (es. nuove liste): modificare `scripts/notion-import.mjs`, `npm run seed`,
  e **aumentare `SEED_VERSION`** in `src/lib/storage.ts`. All'apertura i telefoni già in uso ricevono le
  canzoni nuove (`applySeed`, con `updatedAt` aggiornato così la sync le propaga). Canzoni **mai toccate**
  sul telefono (senza `updatedAt`): prendono la versione del seed (tonalità e cantanti corretti arrivano).
  Canzoni già cantate/modificate: si aggiungono solo cantanti/mood nuovi; titolo, tonalità, date e
  gradimento del telefono non vengono toccati.
- **Sync tra i telefoni:**
  - **Dove si salva** (`api/_store.ts`, 2026-12-12): **Upstash Redis** gratuito (~500.000 operazioni al mese),
    collegato dal Marketplace di Vercel (variabili `KV_REST_API_URL` + `KV_REST_API_TOKEN`, oppure
    `UPSTASH_REDIS_REST_URL`/`_TOKEN`). Stessi nomi di prima come chiavi Redis; versione in `<chiave>:v` e
    scrittura "solo se la versione è quella letta" con uno script Lua (al posto dell'ETag del Blob). Se Upstash
    non è collegato si usa ancora il Blob. Passaggio senza perdite: un documento che in Redis non c'è si legge
    dal Blob e alla prima scrittura finisce in Redis (serve che `BLOB_READ_WRITE_TOKEN` resti finché tutti i
    gruppi sono passati; poi il Blob si può scollegare).
  - Server: `api/sync.ts` su Vercel. Prima di Upstash, nel Blob store **privato** `karaoke-canzoni` (team
    esteralyssas-projects, regione iad1); **un solo documento** per gruppo: `<folder>/state.json` =
    `{ songs, night }` (dal 2026-12-07; prima erano `songs.json` e `night.json`, letti solo se `state.json`
    manca e poi non più aggiornati). Variabile `BLOB_READ_WRITE_TOKEN` creata da Vercel.
  - **Limite gratuito (Hobby) del Blob:** 2.000 scritture ("Advanced Operations") al mese, più le letture
    ("Simple Operations"). Il 2026-12-07 era al 75%. Per risparmiare: un file solo, si salva solo se cambia
    qualcosa, il **solo numero di pescate** non fa partire la sync né salva (`nightSyncSignature`: viaggia
    con la modifica dopo), `groups.json` resta in memoria sul server 10 minuti. Dal 2026-12-12 si passa a
    **Upstash Redis** (vedi sopra), anche per reggere più famiglie.
  - Richiesta: `{ code, songs, night? }` → risposta `{ songs, night?, group }` (la serata è facoltativa
    per compatibilità con versioni vecchie dell'app; `group` = `{ id, name, members }`).
  - Protezione: campo `code` nel corpo JSON (la "chiave di famiglia") confrontato con le impronte in
    `karaoke/groups.json` e con la variabile **`FAMILY_CODE`** su Vercel (spazi ai lati e maiuscole non
    contano, normalizzazione NFC). **Non usare un header** per il codice:
    gli header non accettano lettere accentate e la richiesta fallisce sul telefono. L'header
    `x-family-code` è accettato solo per compatibilità. Senza `FAMILY_CODE` e senza gruppi l'API risponde 503 "not_configured".
    Il codice lo sceglie Ester e lo imposta lei su Vercel (segnato "sensitive"): Claude non lo legge né lo scrive.
  - Variabile impostata dall'utente su Vercel: serve un **redeploy** perché valga.
  - Errori: il server scrive `[sync] …` nei log Vercel (Hobby li tiene 1 ora); la schermata
    Sincronizza mostra "Dettaglio: <status> <errore>". Se l'ETag non torna dopo 4 tentativi,
    il server rilegge, riunisce e salva senza controllo.
  - Unione: una canzone eliminata (`removed`) resta eliminata anche se l'altro telefono l'ha modificata dopo;
    per il resto, canzone per canzone vince la modifica più recente (`updatedAt`); le canzoni nuove
    si sommano. Scrittura con `ifMatch` (ETag): se l'altro telefono ha salvato nel frattempo,
    il server rilegge e riunisce (fino a 4 tentativi).
  - Quando: dopo ogni modifica (5 s di attesa, `SYNC_DELAY_MS`: i tocchi ravvicinati = un salvataggio), uscendo dall'app se c'è una modifica in attesa, all'apertura, al ritorno della rete,
    quando si torna sull'app e ogni minuto con l'app aperta. Una modifica fatta mentre una sync è in
    viaggio fa ripartire la sync appena finisce (`again` in App.tsx; prima aspettava il minuto dopo e
    a schermo spento non partiva: "per dopo" della mamma che non arrivavano, 2026-12-05).
  - Chiave di famiglia sul telefono in `karaoke.family.v1`; pallino di stato sul bottone del Profilo in home e nelle Impostazioni del Profilo.
    Nel campo la chiave è nascosta (tipo password) con l'**occhietto** per mostrarla/nasconderla.
  - Limite noto: se tutti e due i telefoni cambiano la *stessa* canzone offline, resta la modifica
    più recente (es. un +1 al gradimento può perdersi). Per due persone va bene.
- **Serata (condivisa tra i telefoni):** `karaoke.serata.<gruppo>.v1` e `night` dentro `<folder>/state.json`, `src/lib/night.ts`.
  - **Giorno della serata da mezzogiorno a mezzogiorno** (`nightDay`): le serate sono a cavallo della
    mezzanotte, sabato 01:00 è ancora sabato sera. Le canzoni viste (`seen`) valgono per quel giorno.
  - Forma: `{ date, seen: {id: ms}, resetAt, draws, serata, serataAt, live?, history?, next? }`.
  - `next` = canzoni **per la prossima serata** (stella in *Le canzoni* senza serata in corso, "la prossima
    volta facciamo questa?"): `{idCanzone: {at, on}}`, unione = modifica più recente. *Inizia serata* le passa
    tutte in `live.later` (per dopo) e le spegne in `next`. Facoltativo come `live`/`history`.
  - `live` = **serata al locale in corso** (`Inizia serata`): `{ id, startedAt, locale, paese, dj, infoAt,
    sung: {"<idCanzone>:<ms>": {id, at, who, title, artist, key}}, later: {idCanzone: {at, on, draw}} }`.
    Anche una serata del registro può avere `removed: ms` (**eliminata**, lapide come sopra: `pastNights` la salta,
    l'unione tiene la più recente, eliminata su un telefono = eliminata per tutti).
    `sung` può avere `removed: ms` (canzone tolta perché segnata per sbaglio): resta nel file perché la
    sync non la faccia ricomparire; `sungList`/`sungCount` la saltano.
    `history` = **registro** delle serate chiuse (stessa forma senza `later`, più `closedAt` e `auto`).
    Titolo/artista/tonalità sono copiati in `sung`, ma il dettaglio serata mostra **titolo e artista attuali**
    della canzone (una correzione in Modifica si vede subito, richiesta di Ester 2026-12-11); la copia serve
    solo se la canzone non c'è più. La tonalità resta quella di quella sera.
  - Inizia e Chiudi serata azzerano le canzoni viste (si riparte con tutte). Una serata dimenticata
    aperta si chiude da sola il mezzogiorno dopo (`expireLive`, `auto: true`), uguale su tutti i telefoni.
  - Unione: stesso giorno → canzoni viste sommate (tranne quelle prima dell'ultimo `resetAt`), pescate =
    il numero più alto, interruttore serata = scelta più recente (`serataAt`); giorni diversi → vale la
    più recente. `live` e `history` si uniscono sempre, qualunque sia il giorno: registro per id;
    cantate sommate (una tolta resta tolta: `removed` = "lapide", vedi sotto); `later` e locale/paese/DJ = modifica più recente. Una serata chiusa su un telefono
    è chiusa per tutti (quello che l'altro ha segnato dopo finisce nel registro). Due serate diverse
    iniziate offline: resta la più recente, l'altra (se ha canzoni) va nel registro.
  - Compatibilità: `live`/`history` sono facoltativi; le versioni vecchie dell'app li ignorano e il server
    (codice nuovo) non li perde mai. Il vecchio formato (`seen` come elenco) viene convertito all'apertura.
  - La canzone mostrata sulla card non è condivisa: ogni telefono pesca la sua.
- **Chi sono io** (`karaoke.me.v1`): scelto nel Profilo toccando il proprio nome; solo su questo telefono.
- **Eliminare una canzone** (richiesta di Ester, 2026-12-26): *Elimina la canzone* in fondo a Modifica canzone, con
  conferma, vale per tutto il gruppo. Resta salvata come lapide (`removed`): in App.tsx `allSongs` = tutte (sync e
  salvataggio), `songs` = solo quelle vive (schermate e pesca). Le serate passate la mostrano ancora. Non si
  recupera: si riaggiunge a mano. Nella famiglia la vede **solo Ester** (come per le serate; scelta di Claude per
  coerenza, da confermare); nelle famiglie senza Ester la vedono tutti.
- **Doppioni** (richiesta di Ester, 2026-12-26; `src/lib/duplicates.ts`): in Nuova canzone, e in Modifica se cambiano
  titolo o artista, senza contare maiuscole, accenti e punteggiatura. Stesso titolo e artista → "C'è già in lista",
  non si salva, *Apri quella*. Stesso titolo con artista diverso o mancante, o titolo quasi uguale dello stesso
  artista → "Forse c'è già", si può dire *È un'altra canzone* e salvare.
- **Solo Ester** (decisione di Ester, 2026-12-06; `ADMIN_ID = 'ester'` in App.tsx, cioè chi ha scelto «Ester»
  in «Chi sei?»): può **eliminare una serata** del registro (bottone *Elimina la serata* nel dettaglio di una
  serata chiusa, con conferma) e **togliere canzoni cantate** (la × nel dettaglio serata). Gli altri non vedono
  né la × sulle cantate né *Elimina*. La × su «Per dopo» resta per tutti (non sono cantate).
- **Tema:** giorno/notte; al primo avvio segue il tema del telefono, poi ricorda la scelta. Si cambia dal Profilo.
- **Versione semplice** (`karaoke.simple.v1`, solo su questo telefono, interruttore nel Profilo): **stesse
  schermate e stesse funzioni, cambia solo la grafica** (decisione di Ester, 2026-12-06): `data-simple` su
  `<html>`, regole `[data-simple]` in fondo ad `app.css` (scritte più grandi, superfici piene senza
  trasparenze, niente macchie di sfondo, "Indietro" e "Profilo" scritti per intero: classe `.simple-only`).
  I bottoni con solo un simbolo mostrano una parola (classe `.has-word`: + → *Aggiungi*, × → *Togli*, occhietto →
  *Mostra*/*Nascondi*; la stella della lista ha sotto *Scegli*/*Scelta*). Ogni bottone nuovo con solo un'icona va trattato così.
  Non aggiungere funzioni solo a una delle due versioni.
  Nelle barre in alto della versione semplice il bottone della guida resta «?» (non c'è posto per «Guida»;
  in home invece c'è scritto «Guida»); se la barra ha anche un bottone (Chiudi serata, Serata: sì, In corso, Aggiungi)
  il titolo va sulla riga sotto.
- **Guida** (richiesta di Ester, 2026-12-06): la pagina si oscura e si illumina un elemento alla volta con un
  fumetto che spiega a cosa serve (Salta / Avanti / Ho capito). Parte **da sola la prima volta** che si apre
  ogni pagina (home, pesca in serata, schede, Le canzoni, Nuova/Modifica canzone, chiave, Profilo, dettaglio
  serata, e i fogli Inizia serata / Chiudi serata / Aggiungi una canzone); poi si rivede col bottone **«?»** in alto
  (in `TopBar`, nella home e in alto a destra nei fogli, via `HelpContext`). Nel
  Profilo › Impostazioni › *Guida* si fa ripartire in tutte le pagine. Pagine già viste in `karaoke.tour.v1`
  (solo su questo telefono). Testi e passi in `src/lib/tour.ts`: ogni passo = selettore CSS dentro
  `[data-page="…"]` (attributo sul `<main>` di ogni schermata); i passi senza elemento si saltano.
  **Se si aggiunge o cambia un bottone importante, aggiornare i passi della guida.** Lo scuro è un SVG con il
  buco (non `box-shadow` enorme). Il fumetto si misura e va dove ci sta (sotto, sopra, oppure in basso sopra l'elemento se
  è troppo grande), tenendo conto della barra di Android (`--nav-overlay`): era tagliato sul Samsung in versione semplice.

## Schermate (dal mockup)
1. **Home** (riorganizzata il 2026-12-06, **minimal e pulita**) — in alto il bottone del **Profilo** (iniziale
   di chi sono, con il pallino della sync); al centro, con tanto spazio vuoto, il disegno dei due microfoni a
   dado dell'icona (colori del tema, `--art-*` in `app.css`), il titolo e una pastiglia con la serata in corso
   (locale · cantate) o le canzoni scelte per la prossima serata; in basso **due bottoni affiancati con un
   disegno**: **Pesca** (due dadi) e **Le canzoni** (pila di schede). Niente riquadri giganti. Senza chiave:
   "Inserisci la chiave di famiglia" e bottoni disattivati. **Swipe verso destra** sulla home → Profilo.
   **Si pesca solo in serata**: *Pesca* senza serata in corso apre il foglio **Inizia serata**; dopo "Si
   comincia!" si arriva alla pesca della serata (indietro → home).
2. **Pesca in serata** (`Night.tsx`) — fascia della serata (tocco → "Stasera"), "Chi canta?" (un bollino per
   componente, anche più insieme), "Che atmosfera?" (mood multipli), **"Solo tonalità originale"** e il
   bottone **Pesca** che apre le schede. In alto *Chiudi serata* (→ foglio Chiudi → home).
   **Schede** (`Draw.tsx`): titolo, artista, tonalità, ultima volta cantata, chi canta. Swipe/pulsanti:
   *Un'altra* (scarta), **⭐ Dopo** e **La scrivo**. Significato (Ester): *La scrivo* = "la scrivo adesso sul
   foglio del DJ" (conta come cantata: ultima volta, gradimento +1, nella serata); *Dopo* = "la scrivo
   appena passa il DJ": va nella lista **Per dopo** di "Stasera". Dopo *La scrivo*: "Scrivetela!" con
   titolo e tonalità grandi.
   **Le canzoni per dopo non escono mai in pesca** (decisione di Ester, 2026-12-05: prima tornavano come
   prima pescata su tutti e due i telefoni, e se l'altro telefono la scartava spariva per tutti).
   Si segnano dalla lista Per dopo (*Scritta*) o si tolgono con la ×.
   Stato vuoto: "Finite le canzoni" → *Cambia filtri* / *Ricomincia la serata*.
3. **Le canzoni** — elenco con ricerca, **bollini "chi canta" sempre visibili** sotto la ricerca (stessa
   regola della pesca, con una frase che la spiega), ordinamento in un menu a tendina (da più tempo /
   recenti / A–Z) e **Filtri** accanto (mood, "mai cantate"), tutto su una riga. Dopo Modifica o Aggiungi la lista torna com'era
   (scorrimento, ricerca, filtri, ordine; se la canzone toccata non si vede, ci scorre sopra).
   Tornando in home la lista riparte da capo.
   Ogni canzone ha una **⭐ stella**: con una serata in corso la mette per dopo (lista Per dopo di
   "Stasera", fuori dalla pesca); senza serata la segna **per la prossima serata** (`next`), e all'inizio
   della serata finisce tra quelle per dopo. Di nuovo la stella = tolta.
4. **Nuova canzone** — titolo, artista, tonalità, chi la canta, mood → *Salva canzone*.
5. **Modifica canzone** — si apre toccando una canzone in *Le canzoni*; stesso modulo già compilato,
   in più "Segna come mai cantata". Tonalità da −12 a +12. "Chi la canta": bollini persona (anche più
   di uno) e, se sono più persone, "Chi la canta anche da solo/a?" (nessuno = solo insieme), con una
   frase che spiega quando esce in pesca.
6. **Chiave di famiglia** — dal Profilo (Impostazioni): chiave (con occhietto), gruppo e componenti, stato della sync.
7. **Inizia serata** (foglio dal basso) — locale, paese, DJ, **tutti e tre obbligatori** (decisione di Ester,
   2026-12-06: se ne manca uno il campo diventa rosso e la serata non parte); i locali delle ultime serate
   come suggerimento (un tocco compila anche paese e DJ); dice quante canzoni erano state scelte per questa
   serata. **Chiudi serata** — riepilogo → *Chiudi e salva*.
8. **Profilo** (entra da sinistra) — chi sono, **Impostazioni** (chiave di famiglia e stato della sync,
   tema notte, versione semplice), i componenti del gruppo (tocco = "sei tu"), numeri (serate,
   cantate da me o in tutto, locale più frequentato; serata in corso compresa) e **Le serate** (registro, con quella in corso in cima).
9. **Dettaglio serata** (entra da destra) — locale, paese, DJ, data e orari, chi ha cantato, canzoni
   cantate in ordine con chi e tonalità. Per la serata in corso: **"Aggiungi una canzone"** (foglio con
   ricerca, propone prima quelle per dopo, e "Chi l'ha cantata?") con due bottoni: *Segna come cantata*
   (vale come *La scrivo*: ultima volta, gradimento +1, non esce più in pesca stasera) e **⭐ Per dopo**
   (canzone che si vuole cantare ma non ancora chiesta al DJ). Sopra le cantate, la sezione **Per dopo**:
   ("da scrivere quando passa il DJ") ogni canzone ha *Scritta* (segnata cantata da chi è scelto in "Chi
   canta?") e la × per toglierla.
   Info della serata e "Aggiungi una canzone" restano fermi in alto: scorrono solo le canzoni. La **×** su una canzone cantata
   (stasera o nel registro) chiede "Toglierla dalla serata?" → *Togli*: sparisce dalla serata e stasera
   torna in pesca (ultima volta e gradimento della canzone restano come sono).
- **Fogli dal basso** (Inizia/Chiudi serata, Aggiungi una canzone): si chiudono **trascinandoli verso il basso**
  dal trattino o dal titolo (richiesta di Ester, 2026-12-06: il trattino ha senso solo se si può fare), oltre che
  toccando fuori o con la freccia indietro.
- **Freccia indietro di Android**: tutte le schermate (Pesca, Lista, Nuova/Modifica canzone, Chiave,
  Profilo, Dettaglio) e i fogli sono voci nella cronologia del browser (`pushState`, `Nav` in App.tsx),
  quindi "indietro" torna alla schermata prima invece di uscire. I pulsanti ← usano `history.back()`.
- **Swipe del profilo**: `.home` ha `touch-action: pan-y`, altrimenti sul telefono il browser si prende il
  gesto orizzontale e lo annulla (`pointercancel`). Partire un po' dentro lo schermo: dal bordo sinistro
  Android fa il suo "indietro".

## Modello dati di una canzone
```
{ id,       // stringa (slug del titolo per le canzoni importate, UUID per le nuove)
  title, artist,
  key,      // tonalità: intero rispetto all'originale (0 = Originale, −2, +1…)
  people,   // chi la canta: id dei componenti del gruppo, es. ['ester' | 'mamma' | 'papa' | 'vale'] (una o più)
  solo,     // chi tra loro la canta ANCHE da solo/a ([] = solo insieme)
  singers,  // FORMATO VECCHIO, derivato da people/solo (legacySingers): serve solo alle versioni vecchie
            // dell'app ancora sui telefoni. Valori: 'ester'|'mamma'|'papa' (da soli), 'insieme' (Ester+mamma),
            // 'vale' (Ester+Vale), 'ester_papa', 'papa_mamma'. Il seed.json è ancora in questo formato:
            // normalizeSong (src/lib/people.ts) lo converte all'apertura e alla sync (gruppo → tutti, nessuno solo).
  moods,    // ['allegra' | 'ballare' | 'gruppo']
  lastSung, // data ultima volta cantata 'YYYY-MM-DD', null = mai cantata
  score,    // gradimento: +1 quando si canta, −1 quando si scarta
  updatedAt } // ms dell'ultima modifica (0/assente = mai toccata); decide chi vince nella sync
  removed,  // ms, solo se eliminata (lapide): non si mostra e non torna con la sync
```

## Regole di pesca (decise)
- **"Chi canta?" = persone**: un bollino per componente del gruppo (`members` dal server; `PEOPLE` in
  `types.ts` sono solo i 4 di base con cui nasce il gruppo famiglia), anche più insieme. Default: i primi due.
  Regola (`singsFor` in `src/lib/people.ts`, decisa da Ester):
  - **una persona** → canzoni che quella persona canta **anche da sola** (`solo` la contiene);
  - **due o più** → canzoni in cui ci sono **tutte** le persone scelte (`people` le contiene tutte),
    duetti o canzoni che cantano anche separatamente.
  Esempi: *7 years* = Ester+Vale, solo Ester → esce con "Ester" e con "Ester e Vale".
  *In the end* = Ester+Vale, nessuno solo → esce solo con "Ester e Vale".
  **Canzoni di gruppo** = tutte e 4 le persone, nessuno solo → escono con qualsiasi scelta di 2+ persone,
  così il filtro "Di gruppo" funziona sempre.
  Nessuna canzone → "Nessuna canzone per questa combinazione" e Pesca disattivato. Default: Ester + Mamma.
- I **mood si combinano in OR** (basta che la canzone ne abbia uno). Il filtro "Chi canta" in *Le canzoni*
  usa la stessa regola della pesca.
- I bollini si stringono in altezza e in larghezza: con 4 persone la home sta ancora in 375×600.
- **Modalità serata** attiva di default: niente ripetizioni nella stessa serata
  (cantate e scartate non tornano).
- Pescata casuale pesata: peso = `max(0.5, 3 + score) × (1 + min(giorni, 90) / 30)`.
- **Ogni 5ª pescata**: la canzone non cantata da più tempo (le "mai cantate" per prime).
- Non ripescare subito la stessa canzone appena mostrata.
- **Solo tonalità originale** (facoltativo): pesca solo canzoni con `key === 0`, per i karaoke
  dove il video non si può trasporre. Ricordato sul telefono (`karaoke.original.v1`),
  **non** sincronizzato: dipende dal locale in cui si è, non dalla serata.

## Design
- Tema **Material** (seed `#A8EBF1`, verde acqua), giorno = schema light, notte = schema dark.
  Il mockup usava una palette indaco provvisoria: nell'app è già sostituita.
- Layout, forme (vetro, card che si trascina, pulsante Pesca grande) e testi come nel mockup.
- **Velocità (2026-12-05):** niente `backdrop-filter` (il vetro sfocato) e niente `filter: blur` sulle macchie
  di colore dello sfondo (ora `radial-gradient`): l'aspetto è lo stesso, ma su Android la sfocatura
  ricalcolata a ogni scorrimento/trascinamento era la parte più pesante. Non rimetterli. Provato
  `content-visibility` sulla lista: rompe il ritorno al punto giusto dopo Modifica, scartato.
- **Icona dell'app** ("duetto di dadi", scelta da Ester): due microfoni con la testa a dado, speculari
  e distanziati, uno verde acqua (#9DF0F8) e uno azzurro (#D7E3FF), con una nota musicale bianca in mezzo,
  su fondo #00696F. Sorgente: `design/icone/d-duetto-dadi.svg`, copiata in `public/favicon.svg`; le PNG si
  rigenerano con `npm run icons` (`pwa-assets.config.mjs`: sfondo verde acqua fino ai bordi per iPhone e
  Android maskable). In `design/icone/` ci sono anche le proposte scartate (a-microfono, b-due-voci, c-dado).
- **Bottoni mai schiacciati** (2026-12-27): dentro i contenitori che scorrono (`.form`, `.profile`, `.sheet`,
  `.pick-list`) i figli hanno `flex-shrink: 0`; senza, i bottoni con altezza fissa diventano una strisciolina.
  Un contenitore nuovo che scorre va aggiunto a quella regola in `app.css`. Nella versione semplice i titoli
  lunghi in alto vanno su due righe, mai tagliati coi puntini.
- Mobile first, target touch ≥ 44px, testi accessibili (contrasto ≥ 4.5:1).
- **Layout fisso allo schermo:** la pagina non scorre mai (`html, body { overflow: hidden }`,
  `.app` alta `100dvh`). La guida può spostare l'app per mostrare un elemento (`scrollIntoView`, voluto da
  Ester), ma **finita la guida la rimette com'era** (`Tour.tsx`): prima restava spostata di 20px e i bottoni
  in alto erano tagliati (2026-12-11). La home deve stare sempre tutta in una schermata: le misure usano
  `clamp(min, …dvh, max)` e si stringono sugli schermi bassi (blocco "layout fisso allo schermo"
  in fondo ad `app.css`). Provata a 375×600, 375×667, 390×844. Se si aggiunge qualcosa alla home,
  riprovare a 375×600. Lista e moduli scorrono solo al loro interno.
- **Barra dei tasti di Android sopra l'app** (telefono di Ester, Samsung, 2026-12-05): l'app installata si
  disegna fino al fondo dello schermo, sotto la barra a tre tasti, ma `env(safe-area-inset-bottom)` è 0, e
  Lista/Aggiungi e il bottone dei fogli finivano nascosti. `src/lib/viewport.ts` se ne accorge (app
  installata su Android, schermo meno finestra < 40px) e mette `--nav-overlay: 48px`; in CSS si usa
  `--safe-bottom` (mai `env(safe-area-inset-bottom)` da solo) e le misure della home usano `--vh` = 1%
  dell'altezza visibile (al posto di `dvh`). Simulazione: 375×780 con `--nav-overlay: 48px`.
  In più (2026-12-06, home tagliata in basso anche con la barra opaca): l'altezza dell'app è misurata in JS,
  `--app-h` = `window.innerHeight` (`.app { height: var(--app-h, 100dvh) }`, e `--vh` parte da lì), perché
  su quel telefono `100dvh` risultava più alto dello spazio visibile.

## Da fare / decisioni aperte
- [x] Stack e prima versione della PWA.
- [x] Dati **offline** sul telefono (localStorage).
- [x] Tema Material al posto della palette provvisoria.
- [x] Canzoni importate da Notion (133).
- [x] Hosting su **Vercel** (deploy automatico da GitHub).
- [x] **Sync gratuita** tra i 2 telefoni (Vercel Blob privato + codice famiglia).
- [x] Impostare `FAMILY_CODE` su Vercel e inserire lo stesso codice sui due telefoni.
- [x] Modificare una canzone dalla lista.
- [x] Canzoni legate al gruppo di famiglia (id), nessuna canzone senza chiave, occhietto sulla chiave,
      bollini dai componenti del gruppo (2026-11-29).
- [x] Crea la tua famiglia dall'app, con codice d'invito facoltativo e notifica a Ester (2026-12-12).
- [ ] Collegare Upstash su Vercel (Ester) e, per le notifiche, `NOTIFY_URL` + app ntfy.
- [ ] Pagine per cambiare i componenti di un gruppo: per ora a mano in `karaoke/groups.json`.
- [x] Eliminare una canzone, con lapide per la sync, e controllo dei doppioni (2026-12-26).
- [x] Sync verificata tra i due telefoni (2026-11-27): pallino verde.
- [ ] Assegnare i mood alle canzoni importate (da Notion arriva solo "Di gruppo").
- [ ] Sistemare i refusi nei titoli/artisti presi da Notion (es. "Che to dico a fa",
      "Ossesione", "Comacose", "Boombadash", "Malika Ayanne"): importati tali e quali.

**In sospeso dalla sessione del 2026-11-27 (da riprendere con Ester):**
- [ ] **Duetti di papà**: confermati solo *Quella carezza della sera* e *Ti lascerò* (papà e mamma) e
      *La luna e la gatta* (Ester e papà); le altre 18 sono "solo papà" in attesa che Ester segni gli
      altri duetti. Ora si possono sistemare anche dall'app (Modifica canzone → Chi la canta /
      anche da solo); oppure 4° elemento nella lista `papa` di `scripts/notion-import.mjs`,
      `npm run seed`, `SEED_VERSION` + 1.
- [x] **Canzoni di gruppo**: deciso — di tutti, escono con qualsiasi scelta di 2+ persone.
- [ ] **Artisti incerti**: *Sigarette* (messo Lucio Corsi, titolo di più artisti), *La valigia sul letto*
      e *Domani* (artista vuoto, non trovato), *Iris* (messo Biagio Antonacci; potrebbe essere Goo Goo Dolls).
- [ ] **"Heaven ("**: riga tagliata nella lista di Ester, non importata: chiedere titolo e artista.
- [ ] Verificare sui telefoni che le canzoni convertite siano giuste (in particolare quelle con 3 persone,
      es. *Non vivo più senza te* = Ester, Mamma, Papà, solo Papà: esce anche con "Ester e Papà").

**Modalità serata e Profilo (brainstorming del 2026-12-05, mockup su Penpot prima del codice):**
- Le serate karaoke sono **sempre fuori, nei locali**, e vanno **a cavallo della mezzanotte**. Il telefono
  serve solo a scegliere (la canzone parte dal DJ); ognuno usa il suo, per questo tutto è sincronizzato.
- Oggi la serata vale per il giorno di calendario (`today()` in `src/lib/format.ts`): a mezzanotte
  ricomincia → **da cambiare**. Deciso: bottoni **"Inizia serata" / "Chiudi serata"**; se ci si dimentica
  di chiuderla, ripiego da mezzogiorno a mezzogiorno.
- All'inizio della serata: **locale, paese, DJ** (data automatica).
- Ogni serata fa storia a sé: le canzoni cantate una sera possono tornare nelle serate dopo.
- **Registro delle serate**: data, locale, paese, DJ, chi c'era, e **solo le canzoni cantate** (le scartate no).
- **Niente liste salvate** (tipo "Natale", "il locale X"): non servono.
- **Profilo personale**: chi sono, i componenti della famiglia con cui condivido le canzoni (pensato anche
  per quando l'app sarà condivisa con altri gruppi) e il registro delle serate. Ci si arriva dalla home
  sia con un **bottone** sia con uno **swipe verso destra**; la freccia indietro di Android riporta
  alla schermata di prima.
- Mockup fatto sul canvas Design (non Penpot: Ester era fuori casa), fila "Modalità serata e profilo".
- [x] Approvato il mockup (⭐ Dopo compreso) e **implementato nel codice** (2026-12-05).
- [ ] Da provare sui telefoni: serata condivisa tra i due, swipe, freccia indietro di Android.
- [x] ⭐ "Dopo" anche dalla lista *Le canzoni* e freccia indietro in tutte le schermate (2026-12-05).
- [x] Aggiungere a mano una canzone cantata alla serata (2026-12-05).
- [x] Togliere una canzone segnata per sbaglio nella serata (2026-12-05).

## Registro decisioni
- 2026-11-23 — Creato il tema Material (seed `#A8EBF1`) e i token Penpot.
- 2026-11-26 — Mockup interattivo con tema giorno/notte e regole di pesca sopra.
- 2026-11-26 — Collegata la cartella locale al repository GitHub; creata questa memoria.
- 2026-11-26 — Regola di sync: `git pull` a inizio sessione, commit + push dopo ogni modifica (accesso anche da telefono a computer spento).
- 2026-11-26 — Prima versione della PWA: Vite + React + TS, tema Material, dati offline,
  133 canzoni da Notion (Con mamma → Insieme, Mie → Ester, Solo mamma → Mamma,
  Di gruppo → Insieme + mood "Di gruppo"; doppioni uniti per titolo). File di tema spostati in `design/`.
- 2026-11-27 — Pubblicata su Vercel (progetto `karaoke-di-casa`), deploy automatico a ogni push su `main`.
  Nessun database per ora: i dati stanno su ogni telefono; la sync è il prossimo passo.
- 2026-11-27 — Sync tra i telefoni: Vercel Blob privato `karaoke-canzoni` (gratuito, già collegato
  al progetto), API `/api/sync`, protezione con codice famiglia (`FAMILY_CODE`), unione per canzone
  con "vince la più recente". Scartati: Upstash/Neon (servono passaggi in più dal Marketplace)
  e Blob pubblico (cache CDN, letture non aggiornate).
- 2026-11-27 — Ambiente cloud per Claude Code sul web: da creare su claude.ai/code
  (nome KaraokeApp, script di setup `npm install`).
- 2026-11-27 — Sync con pallino rosso sui telefoni: il codice ora viaggia nel corpo della richiesta
  (non nell'header, che rifiuta gli accenti); salvataggio di riserva se l'ETag non torna; log `[sync]`
  e dettaglio dell'errore in app. Aggiunta la modifica delle canzoni (tocco sulla canzone nella lista).
- 2026-11-27 — Anche la serata è condivisa tra i telefoni (canzoni viste, pescate, interruttore,
  "Ricomincia la serata"), salvata in `karaoke/night.json` accanto alle canzoni.
- 2026-11-27 — Filtro "Solo tonalità originale" nella pesca (sotto "Che atmosfera?").
- 2026-11-27 — Layout fisso allo schermo: la home si adatta all'altezza (dopo un "aggiorna" i
  pulsanti Lista/Aggiungi risultavano tagliati), la pagina non scorre più.
- 2026-11-27 — Nuova icona "duetto di dadi" (mix delle 3 proposte: microfono + due voci + dado),
  con la nota musicale al posto del cuore.
- 2026-11-27 — Aggiunte le canzoni di Vale (Notion, 15, cantante nuovo "Con Vale" = duetti Ester+Vale)
  e due liste vecchie di Ester (duetti con la mamma + solo sue): 180 canzoni in tutto (+47). Doppioni uniti,
  tonalità del database tenute, artisti corretti per le liste vecchie (es. Le tasche piene di sassi →
  Jovanotti, La camisa negra → Juanes, Mary → Gemelli Diversi). Esclusa "Heaven (" (riga tagliata).
  Papà: nessuna lista su Notion, non aggiunto. `SEED_VERSION` = 2.
- 2026-11-27 — "Chi canta?" diventa a persone (Ester, Mamma, Papà, Vale) con scelta multipla, al posto
  di un cerchio per ogni combinazione (proposta di Ester). Aggiunti papà (18 da solo, 2 con la mamma:
  Quella carezza della sera, Ti lascerò; 1 con Ester: La luna e la gatta — le altre in attesa di conferma),
  la lista "Mamma" e il resto dei duetti con la mamma (Renga, Negramaro…): 236 canzoni. Tonalità −3 da
  lista per Maledetta primavera, L'uomo che amava le donne, Senza pietà, Karaoke, Dance monkey; Iris +1.
  Artisti incerti: Sigarette (messo Lucio Corsi), La valigia sul letto e Domani (vuoti), Iris (messo
  Biagio Antonacci). `SEED_VERSION` = 3 (le canzoni mai toccate prendono la versione nuova).
- 2026-11-27 — Nuovo modello "chi canta" proposto da Ester: ogni canzone ha le persone che la cantano
  (`people`) e chi la canta anche da solo (`solo`), al posto delle combinazioni. Pesca: una persona →
  solo le canzoni che canta anche da sola; più persone → canzoni in cui ci sono tutte. Canzoni di gruppo
  di tutti. Dati vecchi convertiti senza perdite; il formato vecchio (`singers`) resta scritto accanto
  per i telefoni non ancora aggiornati.
- 2026-11-28 — *Le canzoni* ricorda la posizione: dopo aver modificato (o aggiunto) una canzone si torna
  allo stesso punto della lista, con ricerca e filtri invariati (richiesta di Ester).
- 2026-11-29 — **Gruppi di famiglia** (richiesta di Ester): la chiave di famiglia identifica un gruppo con
  un id; canzoni, tonalità e serata sono salvate per gruppo (server: `karaoke/groups.json` + una cartella
  per gruppo; telefono: chiavi localStorage con l'id del gruppo), così persone fuori dalla famiglia non
  cambiano le tonalità della famiglia. Il gruppo `famiglia` nasce da `FAMILY_CODE` e tiene i file di prima.
  Senza chiave (o con chiave sbagliata) non si vede nessuna canzone. Campo chiave nascosto con l'occhietto
  mostra/nascondi. I bollini della home vengono dai componenti del gruppo (oggi i 4, scritti a mano nel
  db; pagine di gestione rimandate). Nell'interfaccia "codice famiglia" diventa "chiave di famiglia".
- 2026-12-05 — **Modalità serata e Profilo** (brainstorming con Ester, mockup sul canvas, poi codice).
  Serate solo nei locali e a cavallo della mezzanotte: giorno della serata da mezzogiorno a mezzogiorno;
  bottoni Inizia/Chiudi serata (locale, paese, DJ), chiusura automatica il mezzogiorno dopo. Registro delle
  serate (solo le cantate) nel Profilo, condiviso tra i telefoni dentro `night.json`. ⭐ Dopo nella pesca.
  Profilo personale: "chi sono" sul telefono + componenti del gruppo; si apre col bottone o con lo swipe
  verso destra; freccia indietro di Android gestita con la cronologia del browser. Niente liste salvate.
- 2026-12-05 — ⭐ dalla lista (esce alla pescata dopo), freccia indietro di Android in tutte le schermate,
  swipe del profilo sistemato sul telefono (`touch-action`), canzoni cantate aggiunte a mano dal dettaglio
  di stasera (richieste di Ester).
- 2026-12-05 — Si può togliere una canzone cantata segnata per sbaglio (× nel dettaglio serata), con
  "lapide" `removed` perché la sync non la faccia tornare.
- 2026-12-05 — Home e fogli nascosti in basso dalla barra di Android sul telefono di Ester: spazio per la
  barra (`--nav-overlay`, `--safe-bottom`) e misure della home sull'altezza visibile (`--vh`).
- 2026-12-05 — "Aggiungi una canzone" anche per dopo; sezione Per dopo nel dettaglio di stasera con
  *Cantata* e × (richiesta di Ester).
- 2026-12-05 — App più veloce sul telefono: tolte le sfocature (vetro e sfondo), stesso aspetto.
- 2026-12-05 — Pesca in serata: le canzoni "per dopo" non escono più in pesca (stanno in "Stasera");
  sync che riparte subito se si tocca qualcosa mentre è in viaggio.
- 2026-12-05 — Mockup della serata allineato al codice (nuovi riquadri Stasera, Aggiungi una canzone, Le canzoni ⭐).
- 2026-12-05 — Le canzoni: filtro per chi canta sempre visibile, ordinamento a tendina + Filtri su una riga.
- 2026-12-05 — Mockup "Versione semplice" (per un 60enne abituato alla lista): parole al posto delle icone,
  niente swipe, una cosa per schermata (atmosfera/tonalità originale/sync/tema in Impostazioni), testo grande,
  tonalità a parole («−3 · più bassa»), schermata «Dite al DJ», Stasera con due liste, niente profilo.
  Solo proposta: se piace, nell'app sarebbe un'impostazione per telefono («Modalità semplice»).
- 2026-12-06 — **App riorganizzata** (idea di Ester): home in due parti (Pesca, Le canzoni) + Profilo;
  tema, chiave/sync e statistiche nel Profilo, con l'interruttore della **versione semplice** (stesse funzioni,
  solo grafica diversa). Si pesca solo in serata: Pesca senza serata → Inizia serata; i filtri stanno nella
  pesca della serata. *La canto* → **La scrivo** (adesso sul foglio), *Dopo* = quando passa il DJ, *Cantata* →
  *Scritta*. Stella in *Le canzoni* anche senza serata: "per la prossima serata" (`next`).
  Tonalità senza "più alta/più bassa" (non serve).
- 2026-12-06 — Home più bella (richiesta di Ester): minimal, illustrazione dei microfoni con spazio vuoto e
  due bottoni piccoli con disegno (Pesca, Le canzoni) al posto dei due riquadri grandi.
- 2026-12-06 — Guida al primo uso di ogni pagina (pagina oscurata, un elemento alla volta), rivedibile col «?».
- 2026-12-06 — Fogli chiudibili trascinandoli in basso; guida anche nei fogli.
- 2026-12-06 — Solo Ester elimina serate e toglie canzoni cantate; per gli altri niente ×.
- 2026-12-06 — Inizia serata: locale, paese e DJ obbligatori.
- 2026-12-06 — Mockup allineato all'app (home minimal, pesca in serata, impostazioni nel profilo); versione semplice: parole anche su +, ×, occhietto e stella; altezza dell'app misurata in JS (home tagliata sul Samsung).
- 2026-12-07 — Mail di Vercel: 75% delle 2.000 scritture gratuite del Blob. Sync più parsimoniosa: canzoni e
  serata in un solo file (`state.json`), sync 5 s dopo l'ultima modifica, le pescate da sole non salvano,
  gruppi in memoria sul server. Piano B se non basta: Upstash Redis gratuito.
- 2026-12-11 — Bottoni in alto tagliati (Profilo): la guida spostava l'app e non la rimetteva a posto; ora
  durante la guida si sposta ancora (deciso da Ester), ma alla fine torna com'era.
  Nel dettaglio serata titolo e artista delle cantate sono quelli attuali della canzone (correzioni visibili).
- 2026-12-12 — **Altre famiglie** (richiesta di Ester): "Crea la tua famiglia" nell'app (nome, chiave, componenti;
  ogni famiglia con dati suoi, parte senza canzoni), codice d'invito facoltativo (`INVITE_CODE`), notifica a Ester
  a ogni famiglia nuova (ntfy, `NOTIFY_URL`). Un solo database con i dati separati per famiglia (scartato un
  database per famiglia: i limiti gratuiti sono per account e ogni famiglia andrebbe collegata a mano). Il
  magazzino passa a **Upstash Redis** gratuito (Blob come riserva e fonte del passaggio).
- 2026-12-26 — Eliminare una canzone dalla lista (solo Ester, da Modifica canzone) e controllo dei doppioni: bloccati se
  titolo e artista coincidono, altrimenti solo un avviso (richieste di Ester).
- 2026-12-27 — Bottoni sistemati (segnalazione di Ester): *Elimina la canzone* e *Sincronizza ora* erano schiacciati;
  controllate tutte le schermate, normale e semplice, giorno e notte. Versione semplice: titoli in alto interi.
