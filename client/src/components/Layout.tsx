/** Спільний каркас сторінок: верхня навігаційна панель (світла/темна) і контейнер вмісту. */
import { Link, NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../lib/format';
import { Icon, Logo } from './ui';
import type { IconName } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

/** Верхня панель навігації. Пункти залежать від ролі користувача. */
export function AppHeader({ dark = false }: { dark?: boolean }) {
  const { user, logout } = useAuth();
  if (!user) return null;

  const items: NavItem[] = [{ to: '/', label: 'Дашборд', icon: 'home', end: true }];
  if (user.role !== 'STUDENT') items.push({ to: '/results', label: 'Результати', icon: 'bar-chart' });
  if (user.role === 'ADMIN') items.push({ to: '/admin', label: 'Адмін-панель', icon: 'shield' });
  items.push({ to: '/profile', label: 'Профіль', icon: 'user' });

  const shell = dark ? 'border-ink-700 bg-ink-950/95 text-ink-100' : 'border-slate-200/80 bg-white/90 text-slate-800';

  return (
    <header className={`sticky top-0 z-30 border-b backdrop-blur ${shell}`}>
      <div className="mx-auto flex h-14 w-full max-w-[1800px] items-center gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="CodeSphere — на головну">
          <Logo dark={dark} />
        </Link>

        <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Основна навігація">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                  isActive
                    ? dark ? 'bg-ink-700 text-white' : 'bg-brand-50 text-brand-700'
                    : dark ? 'text-ink-300 hover:bg-ink-800 hover:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`
              }
            >
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <p className="max-w-[180px] truncate text-[13px] font-bold">{user.name}</p>
            <p className={`text-[11px] font-semibold ${dark ? 'text-ink-300' : 'text-slate-500'}`}>{ROLE_LABEL[user.role]}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${dark ? 'text-ink-200 ring-1 ring-ink-600 hover:bg-ink-800' : 'text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            <Icon name="logout" />
            <span className="hidden sm:inline">Вийти</span>
          </button>
        </div>
      </div>

      {/* Мобільна навігація */}
      <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden" aria-label="Мобільна навігація">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isActive ? (dark ? 'bg-ink-700 text-white' : 'bg-brand-50 text-brand-700') : dark ? 'text-ink-300' : 'text-slate-500'
              }`
            }
          >
            <Icon name={item.icon} className="h-3.5 w-3.5" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}

/** Світла сторінка з шапкою та центрованим вмістом. */
export function PageShell({ children, maxWidth = 'max-w-7xl' }: { children: ReactNode; maxWidth?: string }) {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className={`mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 ${maxWidth}`}>{children}</main>
    </div>
  );
}

/** Заголовок сторінки з підзаголовком та блоком дій праворуч. */
export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
