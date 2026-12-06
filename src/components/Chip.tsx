import { Icon } from './Icon';
import { HelpButton } from './Tour';

export function Chip({
  selected,
  onClick,
  children,
  big = false,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  big?: boolean;
}) {
  return (
    <button type="button" className={`chip${big ? ' chip--big' : ''}`} aria-pressed={selected} onClick={onClick}>
      {selected && <Icon name="check" size={16} stroke={2.4} />}
      {children}
    </button>
  );
}

export function TopBar({
  title,
  onBack,
  action,
  backLabel = 'Torna alla home',
}: {
  title: string;
  onBack: () => void;
  action?: React.ReactNode;
  backLabel?: string;
}) {
  return (
    <header className="topbar">
      <button type="button" className="round glass topbar__back" aria-label={backLabel} onClick={onBack}>
        <Icon name="back" size={22} />
        <span className="simple-only" aria-hidden="true">
          Indietro
        </span>
      </button>
      <h2 className="topbar__title">{title}</h2>
      {action}
      <HelpButton />
    </header>
  );
}
