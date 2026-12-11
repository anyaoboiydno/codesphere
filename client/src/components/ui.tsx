/**
 * Дрібні UI-компоненти: іконки, кнопки, поля форм, бейджі, картки, модалка, вкладки.
 * Для темного робочого простору деякі мають проп `dark`.
 */
import { useEffect } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { TONE_DARK, TONE_LIGHT } from '../lib/format';
import type { Tone } from '../lib/format';

// іконки (лінійні, 24×24)
export type IconName =
  | 'mail' | 'lock' | 'user' | 'users' | 'play' | 'send' | 'save' | 'check' | 'x' | 'clock' | 'cpu'
  | 'plus' | 'trash' | 'edit' | 'logout' | 'download' | 'upload' | 'refresh' | 'shield' | 'code'
  | 'home' | 'book' | 'activity' | 'bar-chart' | 'eye' | 'ban' | 'file-text' | 'chevron-right'
  | 'database' | 'box';

const ICON_PATHS: Record<IconName, ReactNode> = {
  mail: (<><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /><polyline points="22,6 12,13 2,6" /></>),
  lock: (<><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>),
  user: (<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>),
  users: (<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  play: (<polygon points="6 3 20 12 6 21 6 3" />),
  send: (<><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>),
  save: (<><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></>),
  check: (<polyline points="20 6 9 17 4 12" />),
  x: (<><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>),
  clock: (<><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>),
  cpu: (<><rect x="4" y="4" width="16" height="16" rx="2" /><rect x="9" y="9" width="6" height="6" /><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" /></>),
  plus: (<><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>),
  trash: (<><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>),
  edit: (<><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></>),
  logout: (<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>),
  download: (<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>),
  upload: (<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></>),
  refresh: (<><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>),
  shield: (<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />),
  code: (<><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></>),
  home: (<><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></>),
  book: (<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>),
  activity: (<polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />),
  'bar-chart': (<><line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="16" /></>),
  eye: (<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>),
  ban: (<><circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" /></>),
  'file-text': (<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>),
  'chevron-right': (<polyline points="9 18 15 12 9 6" />),
  database: (<><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></>),
  box: (<><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></>),
};

export function Icon({ name, className = 'h-4 w-4' }: { name: IconName; className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      {ICON_PATHS[name]}
    </svg>
  );
}

// логотип
export function Logo({ dark = false, className = '' }: { dark?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-brand-500 text-white shadow-sm">
        <svg width="20" height="20" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M10 9l-3 3 3 3M14 9l3 3-3 3" />
        </svg>
      </span>
      <span className={`text-[17px] font-extrabold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>CodeSphere</span>
    </span>
  );
}

// спінер
export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg width="20" height="20" className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function FullScreenSpinner({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`grid min-h-screen place-items-center ${dark ? 'bg-ink-950 text-ink-300' : 'text-brand-500'}`}>
      <Spinner className="h-8 w-8" />
    </div>
  );
}

// кнопка
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-500 text-white shadow-sm hover:bg-brand-600 active:bg-brand-700',
  secondary: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 active:bg-slate-100',
  ghost: 'text-slate-600 hover:bg-slate-100 active:bg-slate-200',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700 active:bg-rose-800',
  dark: 'bg-ink-700 text-ink-100 ring-1 ring-inset ring-ink-500/50 hover:bg-ink-600 active:bg-ink-500',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  loading?: boolean;
  icon?: IconName;
}

export function Button({ variant = 'primary', size = 'md', loading = false, icon, children, className = '', disabled, ...rest }: ButtonProps) {
  const sizing = size === 'sm' ? 'px-3 py-1.5 text-[13px]' : 'px-4 py-2.5 text-sm';
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-55 ${sizing} ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

// поля форм
export function inputClass(invalid = false): string {
  return `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
    invalid ? 'border-rose-300 focus:ring-rose-100' : 'border-slate-200 focus:border-brand-400 focus:ring-brand-100'
  }`;
}

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor?: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-slate-700">{label}</label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

// повідомлення, бейджі, картки
export function Alert({ kind = 'error', children, className = '' }: { kind?: 'error' | 'success' | 'info'; children: ReactNode; className?: string }) {
  const styles = {
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-brand-200 bg-brand-50 text-brand-800',
  };
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm font-medium ${styles[kind]} ${className}`}>
      {children}
    </div>
  );
}

export function Badge({ tone = 'muted', dark = false, children, className = '' }: { tone?: Tone; dark?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${(dark ? TONE_DARK : TONE_LIGHT)[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${className}`}>{children}</div>;
}

const ACCENTS = {
  brand: 'bg-brand-50 text-brand-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  violet: 'bg-violet-50 text-violet-600',
  sky: 'bg-sky-50 text-sky-600',
  rose: 'bg-rose-50 text-rose-600',
};

/** Картка з показником для дашборда (рис. 4.2). */
export function MetricCard({ label, value, icon, accent = 'brand', hint, bar }: { label: string; value: ReactNode; icon: IconName; accent?: keyof typeof ACCENTS; hint?: string; bar?: number }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-slate-500">{label}</p>
          <p className="mt-1 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">{value}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ACCENTS[accent]}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
      {bar !== undefined ? <ProgressBar value={bar} className="mt-4" /> : null}
      {hint ? <p className="mt-2 text-xs text-slate-500">{hint}</p> : null}
    </Card>
  );
}

/** Смуга прогресу, значення 0–100. */
export function ProgressBar({ value, className = '', dark = false }: { value: number; className?: string; dark?: boolean }) {
  const clamped = Math.max(0, Math.min(100, value));
  const color = clamped >= 100 ? 'bg-emerald-500' : clamped >= 50 ? 'bg-brand-500' : clamped > 0 ? 'bg-amber-500' : 'bg-slate-300';
  return (
    <div className={`h-1.5 overflow-hidden rounded-full ${dark ? 'bg-ink-700' : 'bg-slate-100'} ${className}`} role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-base font-bold text-slate-800">{title}</p>
      {text ? <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{text}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

// модальне вікно
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  // закриття по Esc
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-panel sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Закрити" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// вкладки
export function Tabs<T extends string>({ value, onChange, options, dark = false }: { value: T; onChange: (next: T) => void; options: Array<{ value: T; label: string; count?: number }>; dark?: boolean }) {
  return (
    <div role="tablist" className={`inline-flex gap-1 rounded-xl p-1 ${dark ? 'bg-ink-800' : 'bg-slate-100'}`}>
      {options.map((option) => {
        const active = option.value === value;
        const activeClass = dark ? 'bg-ink-600 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm';
        const idleClass = dark ? 'text-ink-300 hover:text-ink-100' : 'text-slate-500 hover:text-slate-800';
        return (
          <button key={option.value} type="button" role="tab" aria-selected={active} onClick={() => onChange(option.value)} className={`rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition ${active ? activeClass : idleClass}`}>
            {option.label}
            {option.count !== undefined ? <span className={`ml-1.5 text-xs ${active ? 'opacity-70' : 'opacity-60'}`}>{option.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
