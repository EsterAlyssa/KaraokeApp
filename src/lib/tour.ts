// La guida di ogni pagina: i passi, in ordine. Ogni passo mette in evidenza un elemento della pagina
// (selettore CSS cercato dentro [data-page="<pagina>"]; più selettori separati da virgola = il primo
// visibile) e spiega a cosa serve. Senza `sel` il fumetto sta al centro. I passi il cui elemento non
// c'è (es. nessuna canzone per dopo) vengono saltati.

export type TourPage =
  | 'home' | 'serata' | 'draw' | 'list' | 'song' | 'sync' | 'family' | 'profile' | 'detail' | 'start' | 'close' | 'addsung';

export type TourStep = { sel?: string; title: string; text: string };

/** Ultimo passo di ogni foglio che sale dal basso. */
const sheetClose: TourStep = {
  sel: '.sheet__drag',
  title: 'Per chiudere il foglio',
  text: 'Trascinatelo verso il basso da qui, oppure toccate fuori dal foglio.',
};

export const TOURS: Record<TourPage, TourStep[]> = {
  start: [
    {
      sel: '.sheet__form .field',
      title: 'Dove siete stasera',
      text: 'Locale, paese e DJ: vanno scritti tutti e tre, servono per ricordare la serata nel registro.',
    },
    {
      sel: '.chips--sugg',
      title: 'Locali già visti',
      text: 'Un tocco compila anche il paese e il DJ dell’ultima volta.',
    },
    {
      sel: '.sheet__next',
      title: 'Le canzoni scelte',
      text: 'Quelle con la stella per la prossima serata finiscono tra quelle da scrivere quando passa il DJ.',
    },
    {
      sel: 'button[type="submit"]',
      title: 'Si comincia!',
      text: 'La serata inizia anche sull’altro telefono e si va alla pesca.',
    },
    sheetClose,
  ],
  close: [
    { sel: '.sheet__summary', title: 'La serata', text: 'Dove siete e quante canzoni avete cantato.' },
    {
      sel: '.btn-primary',
      title: 'Chiudi e salva',
      text: 'La serata finisce nel registro del profilo e le canzoni tornano tutte in pesca. Se ve ne dimenticate, si chiude da sola a mezzogiorno.',
    },
    { sel: '.btn-glass', title: 'Si canta ancora', text: 'Per tornare alla serata senza chiuderla.' },
    sheetClose,
  ],
  addsung: [
    {
      sel: 'input[type="search"]',
      title: 'Cerca la canzone',
      text: 'Senza scrivere niente vedete quelle da scrivere quando passa il DJ.',
    },
    { sel: '.chips', title: 'Chi l’ha cantata?', text: 'Una o più persone.' },
    {
      sel: '.btn-primary',
      title: 'Segna come cantata',
      text: 'Come «La scrivo»: conta come cantata stasera e non esce più in pesca.',
    },
    {
      sel: '.btn-glass',
      title: 'Per dopo',
      text: 'La volete cantare ma non l’avete ancora chiesta: da scrivere quando passa il DJ.',
    },
    sheetClose,
  ],
  home: [
    {
      title: 'Benvenuti!',
      text: 'Una piccola guida per ogni pagina dell’app. Parte da sola solo la prima volta che aprite una pagina.',
    },
    {
      sel: '.home-btn--draw',
      title: 'Pesca',
      text: 'Si pesca solo durante una serata al karaoke: se la serata non è iniziata, prima la iniziate (locale, paese, DJ).',
    },
    {
      sel: '.home-btn:not(.home-btn--draw)',
      title: 'Le canzoni',
      text: 'Tutte le vostre canzoni: cercatele, modificatele e con la stella sceglietele per la prossima serata.',
    },
    {
      sel: '.me-btn, .home__head .text-btn',
      title: 'Il profilo',
      text: 'Chi sei, la chiave di famiglia, il tema notte, la versione semplice e il registro delle serate.',
    },
    {
      sel: '.help-btn',
      title: 'La guida',
      text: 'Toccate qui quando volete rivedere la guida della pagina in cui siete.',
    },
  ],
  serata: [
    {
      sel: '.night-band',
      title: 'La serata in corso',
      text: 'Toccatela per vedere le canzoni già scritte e quelle da scrivere quando passa il DJ.',
    },
    {
      sel: '.singers',
      title: 'Chi canta?',
      text: 'Una persona: escono le canzoni che canta anche da sola. Più persone: quelle che cantano insieme.',
    },
    {
      sel: '.grid3',
      title: 'Che atmosfera?',
      text: 'Facoltativo: scegliete uno o più mood, oppure nessuno per pescare tra tutte.',
    },
    {
      sel: '.toggle-row',
      title: 'Solo tonalità originale',
      text: 'Accendetelo nei locali dove il DJ non può cambiare la tonalità.',
    },
    {
      sel: '.btn-hero',
      title: 'Pesca',
      text: 'Apre le schede con le canzoni pescate, una alla volta.',
    },
    {
      sel: '.topbar .chip',
      title: 'Chiudi serata',
      text: 'A fine serata: le canzoni cantate restano nel registro del profilo.',
    },
  ],
  draw: [
    {
      sel: '.card',
      title: 'La canzone pescata',
      text: 'Titolo, tonalità, ultima volta e chi canta. Potete anche trascinarla: a destra «La scrivo», a sinistra «Un’altra».',
    },
    {
      sel: '.draw__buttons .big-action:nth-child(1)',
      title: 'Un’altra',
      text: 'Non vi va: la scartate e ne esce un’altra.',
    },
    {
      sel: '.draw__buttons .big-action:nth-child(2)',
      title: 'Dopo',
      text: 'La scrivete appena passa il DJ: finisce nella lista «Per dopo» della serata e non esce più in pesca.',
    },
    {
      sel: '.draw__buttons .big-action:nth-child(3)',
      title: 'La scrivo',
      text: 'La scrivete adesso sul foglio del DJ: conta come cantata stasera.',
    },
    {
      sel: '.topbar .chip',
      title: 'Serata: sì / no',
      text: 'Con «sì» stasera le canzoni già uscite non si ripetono.',
    },
  ],
  list: [
    { sel: '.search', title: 'Cerca', text: 'Scrivete un pezzo del titolo o dell’artista.' },
    {
      sel: '.list-who',
      title: 'Chi canta',
      text: 'Mostra le canzoni di chi scegliete, con la stessa regola della pesca.',
    },
    {
      sel: '.list-sort',
      title: 'Ordine e filtri',
      text: 'In cima quelle non cantate da più tempo, le più recenti o in ordine alfabetico. Nei filtri: mood e «mai cantate».',
    },
    {
      sel: '.song',
      title: 'Una canzone',
      text: 'Toccatela per modificarla: tonalità, chi la canta, mood.',
    },
    {
      sel: '.song__star',
      title: 'La stella',
      text: 'Senza serata la sceglie per la prossima serata; durante la serata la mette tra quelle da scrivere quando passa il DJ.',
    },
    {
      sel: '.topbar .round--primary',
      title: 'Aggiungi',
      text: 'Per aggiungere una canzone nuova.',
    },
  ],
  song: [
    {
      sel: '.stepper',
      title: 'Tonalità',
      text: 'Rispetto all’originale: 0 è l’originale, −2 due semitoni sotto, +1 uno sopra.',
    },
    {
      sel: '[aria-labelledby="who-label"]',
      title: 'Chi la canta',
      text: 'Una o più persone. Se sono più di una, sotto scegliete chi la canta anche da solo.',
    },
    {
      sel: '.form button[type="submit"]',
      title: 'Salva',
      text: 'Le modifiche arrivano anche sugli altri telefoni della famiglia.',
    },
    {
      sel: '.btn-danger',
      title: 'Elimina la canzone',
      text: 'La toglie dalla lista su tutti i telefoni. Le serate in cui l’avete cantata restano come sono.',
    },
  ],
  sync: [
    {
      sel: '.secret',
      title: 'La chiave di famiglia',
      text: 'La stessa su tutti i telefoni della famiglia: così vedete le stesse canzoni e la stessa serata.',
    },
    {
      sel: '.sync-status',
      title: 'Sincronizzazione',
      text: 'Pallino verde: tutti i telefoni sono allineati. Funziona anche senza rete e si allinea dopo.',
    },
  ],
  family: [
    {
      sel: '.family-name',
      title: 'Il nome della famiglia',
      text: 'Si vede nella chiave di famiglia e nel profilo.',
    },
    {
      sel: '.family-key',
      title: 'La vostra chiave',
      text: 'Inventatela voi: è quella che scriverete su tutti i telefoni della famiglia.',
    },
    {
      sel: '.family-members',
      title: 'Chi canta',
      text: 'Un nome per ogni persona. Il primo sei tu. Diventano i bollini «Chi canta?».',
    },
  ],
  profile: [
    {
      sel: '.settings',
      title: 'Impostazioni',
      text: 'La chiave di famiglia, il tema notte, la versione semplice (scritte più grandi, stesse funzioni) e questa guida, da far ripartire.',
    },
    {
      sel: '.members',
      title: 'Chi sei?',
      text: 'Toccate il vostro nome: vale solo su questo telefono.',
    },
    { sel: '.stats', title: 'I numeri', text: 'Le serate, le canzoni cantate e il locale dove andate più spesso.' },
    {
      sel: '.profile__nights',
      title: 'Le serate',
      text: 'Il registro: toccate una serata per vedere cosa avete cantato, con chi e in che tonalità.',
    },
  ],
  detail: [
    { sel: '.facts', title: 'La serata', text: 'Locale, paese, DJ, orari e chi ha cantato.' },
    {
      sel: '.profile--fixed .btn-glass',
      title: 'Aggiungi una canzone',
      text: 'Una canzone cantata senza passare dalla pesca, oppure una da scrivere quando passa il DJ.',
    },
    {
      sel: '.sung__btn--primary',
      title: 'Scritta',
      text: 'Quando passa il DJ e la scrivete sul foglio, toccate «Scritta»: diventa cantata.',
    },
    {
      sel: '.sung__x',
      title: 'Togli',
      text: 'Per togliere una canzone segnata per sbaglio.',
    },
    {
      sel: '.btn-danger',
      title: 'Elimina la serata',
      text: 'Toglie la serata dal registro su tutti i telefoni.',
    },
  ],
};
