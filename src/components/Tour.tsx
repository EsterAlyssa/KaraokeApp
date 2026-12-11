// La guida: oscura la pagina, illumina un elemento alla volta e spiega a cosa serve.
// Parte da sola la prima volta che si apre una pagina; il bottone «?» (HelpButton) la fa ripartire.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TourStep } from '../lib/tour';
import { Icon } from './Icon';

/** Fa partire la guida della pagina in cui si è (null = nessuna guida qui). */
export const HelpContext = createContext<(() => void) | null>(null);

/** Bottone «?» per rivedere la guida della pagina. */
export function HelpButton() {
  const start = useContext(HelpContext);
  if (!start) return null;
  return (
    <button type="button" className="round glass help-btn has-word" aria-label="Guida di questa pagina" onClick={start}>
      <Icon name="help" size={22} stroke={1.9} />
      <span className="simple-only" aria-hidden="true">
        Guida
      </span>
    </button>
  );
}

/** Il primo elemento visibile che corrisponde al selettore, dentro la pagina. */
function find(page: string, sel: string): HTMLElement | null {
  const root = document.querySelector(`[data-page="${page}"]`);
  if (!root) return null;
  for (const el of root.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/** I passi che si possono mostrare adesso (quelli senza elemento sulla pagina si saltano). */
export function availableSteps(page: string, steps: TourStep[]): TourStep[] {
  return steps.filter((s) => !s.sel || find(page, s.sel));
}

type Box = { top: number; left: number; width: number; height: number };

const radius = (b: Box) => Math.min(28, b.height / 2, b.width / 2);

/** Lo schermo scuro con il buco (rettangolo arrotondato) sull'elemento in evidenza. */
function shadePath(b: Box | null | undefined, W: number, H: number) {
  const outer = `M0 0H${W}V${H}H0Z`;
  if (!b) return outer;
  const r = radius(b);
  const { top: y, left: x, width: w, height: h } = b;
  return (
    `${outer}M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}` +
    `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
}

export function Tour({ page, steps, onClose }: { page: string; steps: TourStep[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [, setTick] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  /** Altezza del fumetto, misurata dopo averlo disegnato (dipende dal testo e dalla versione semplice). */
  const [bubbleH, setBubbleH] = useState(0);
  const step = steps[i];
  const last = i === steps.length - 1;

  // Porta l'elemento in vista e ne misura la posizione (anche quando cambia la finestra).
  useLayoutEffect(() => {
    const measure = () => {
      const el = step.sel ? find(page, step.sel) : null;
      if (!el) return setBox(null);
      const r = el.getBoundingClientRect();
      setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    const el = step.sel ? find(page, step.sel) : null;
    el?.scrollIntoView({ block: 'center' });
    measure();
    const raf = requestAnimationFrame(measure);
    // Rimisuro anche dopo le animazioni (fogli e pannelli che entrano) e a ogni scorrimento.
    const late = window.setTimeout(measure, 350);
    const onResize = () => {
      measure();
      setTick((t) => t + 1);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', measure, true);
    };
  }, [page, step]);

  useLayoutEffect(() => {
    const h = bubbleRef.current?.offsetHeight ?? 0;
    if (h !== bubbleH) setBubbleH(h);
  });

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, [i]);

  // Durante la guida l'app può scorrere per mostrare un elemento (scrollIntoView sposta anche .app, che non
  // scorre mai da sola): finita la guida la rimetto com'era, sennò i bottoni in alto restavano tagliati (2026-12-11).
  useEffect(() => {
    const els = [document.documentElement, document.body, document.querySelector<HTMLElement>('.app')];
    const before = els.map((el) => el?.scrollTop ?? 0);
    return () => els.forEach((el, k) => el && (el.scrollTop = before[k]));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pad = 8;
  const H = window.innerHeight;
  const hole = box && {
    top: box.top - pad,
    left: box.left - pad,
    width: box.width + pad * 2,
    height: box.height + pad * 2,
  };
  // Spazio davvero visibile: in basso c'è la barra dei tasti di Android (--nav-overlay) e un margine.
  const navOverlay = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-overlay')) || 0;
  const minTop = 12;
  const maxBottom = H - navOverlay - 12;
  const gap = 14;
  // Il fumetto va dove c'è posto: sotto l'elemento, sopra, oppure (elemento troppo grande) in basso sopra di esso.
  const fitsBelow = hole ? hole.top + hole.height + gap + bubbleH <= maxBottom : false;
  const fitsAbove = hole ? hole.top - gap - bubbleH >= minTop : false;
  const preferBelow = hole ? hole.top + hole.height / 2 < H * 0.5 : true;
  const place: 'below' | 'above' | 'over' = !hole
    ? 'over'
    : (preferBelow && fitsBelow) || (fitsBelow && !fitsAbove)
      ? 'below'
      : fitsAbove
        ? 'above'
        : 'over';
  const below = place === 'below';
  const bubbleStyle: React.CSSProperties = !hole
    ? { top: '50%', transform: 'translateY(-50%)' }
    : place === 'below'
      ? { top: hole.top + hole.height + gap }
      : place === 'above'
        ? { bottom: H - hole.top + gap }
        : { bottom: H - maxBottom };
  const arrowLeft = hole ? Math.min(Math.max(hole.left + hole.width / 2, 36), window.innerWidth - 36) : 0;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
      <svg className="tour__shade" aria-hidden="true">
        <path fillRule="evenodd" d={shadePath(hole, window.innerWidth, H)} />
      </svg>
      {hole && (
        <div
          className="tour__hole"
          style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height, borderRadius: radius(hole) }}
        />
      )}
      <div className="tour__bubble" style={bubbleStyle} ref={bubbleRef}>
        {hole && place !== 'over' && (
          <span
            className={`tour__arrow ${below ? 'tour__arrow--up' : 'tour__arrow--down'}`}
            style={{ left: arrowLeft - 16 - 9 }}
            aria-hidden="true"
          />
        )}
        <h2 id="tour-title" className="tour__title">
          {step.title}
        </h2>
        <p id="tour-text" className="tour__text">
          {step.text}
        </p>
        <div className="tour__foot">
          {!last ? (
            <button type="button" className="tour__skip" onClick={onClose}>
              Salta
            </button>
          ) : (
            <span />
          )}
          <span className="tour__dots" aria-label={`Passo ${i + 1} di ${steps.length}`}>
            {steps.map((_, k) => (
              <span key={k} className={`tour__dot${k === i ? ' tour__dot--on' : ''}`} />
            ))}
          </span>
          <button
            ref={nextRef}
            type="button"
            className="tour__next"
            onClick={() => (last ? onClose() : setI(i + 1))}
          >
            {last ? 'Ho capito' : 'Avanti'}
          </button>
        </div>
      </div>
    </div>
  );
}
