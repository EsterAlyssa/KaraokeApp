// Barra di navigazione di Android sopra l'app.
// Su alcuni telefoni (es. Samsung con i tre tasti, Android 15) l'app installata si disegna fino al bordo
// dello schermo, sotto la barra dei tasti, ma il telefono non lo dichiara (env(safe-area-inset-bottom) = 0):
// l'ultimo pezzo della home e dei fogli finisce nascosto. Se l'app occupa quasi tutto lo schermo (manca
// solo la barra di stato in alto), lasciamo in basso lo spazio della barra: variabile CSS --nav-overlay.
const NAV_BAR = 48; // altezza della barra a tre tasti (px CSS)
const STATUS_MAX = 40; // la barra di stato in alto non è più alta di così

export function watchNavOverlay() {
  const android = /Android/i.test(navigator.userAgent);
  const update = () => {
    const app = window.matchMedia('(display-mode: standalone)').matches;
    const portrait = window.innerHeight > window.innerWidth;
    const gap = window.screen.height - window.innerHeight;
    // gap grande = c'è già spazio per le barre (o la tastiera è aperta): niente da fare.
    const overlay = android && app && portrait && gap >= 0 && gap < STATUS_MAX;
    document.documentElement.style.setProperty('--nav-overlay', overlay ? `${NAV_BAR}px` : '0px');
    // Altezza vera della finestra. Su alcuni Samsung 100dvh è più alto dello spazio visibile (arriva sotto
    // la barra dei tasti anche quando la barra è opaca): la home finiva tagliata in basso (2026-12-06).
    document.documentElement.style.setProperty('--app-h', `${window.innerHeight}px`);
  };
  update();
  window.addEventListener('resize', update);
}
