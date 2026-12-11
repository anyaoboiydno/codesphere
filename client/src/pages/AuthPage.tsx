/**
 * Вхід та реєстрація (рис. 4.1 ТЗ): ліворуч форма, праворуч ілюстрація.
 * Поля перевіряються через Zod, ті самі правила діють на сервері.
 */
import { useState } from 'react';
import type { CSSProperties, FormEvent, InputHTMLAttributes } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { fieldErrors, loginSchema, registerSchema, serverFieldErrors } from '../lib/validation';
import { Alert, Button, Field, Icon, inputClass, Logo } from '../components/ui';
import type { IconName } from '../components/ui';

type Mode = 'login' | 'register';

// акаунти з seed, щоб не вводити їх вручну
const DEMO_ACCOUNTS = [
  { label: 'Студент', email: 'student@codesphere.local', password: 'Student123!' },
  { label: 'Викладач', email: 'teacher@codesphere.local', password: 'Teacher123!' },
  { label: 'Адмін', email: 'admin@codesphere.local', password: 'Admin123!' },
];

// Фон правої панелі: точкова сітка, дві світлі плями й градієнт.
// Тільки background-image, без filter/blur: раніше в Safari в кутку картки з’являвся
// чорний квадрат (імовірно через blur усередині закругленого блоку з overflow-hidden).
const ASIDE_STYLE: CSSProperties = {
  backgroundImage: [
    'radial-gradient(#c5cfee 1px, transparent 1px)',
    'radial-gradient(circle at 100% 0%, rgba(160, 180, 250, 0.55) 0, rgba(160, 180, 250, 0) 42%)',
    'radial-gradient(circle at 0% 100%, rgba(180, 220, 250, 0.65) 0, rgba(180, 220, 250, 0) 45%)',
    'linear-gradient(135deg, #eef1fb 0%, #e4e9f8 55%, #f5f6fd 100%)',
  ].join(', '),
  backgroundSize: '22px 22px, auto, auto, auto',
};

// поле вводу з іконкою зліва
function IconInput({ icon, invalid, ...props }: InputHTMLAttributes<HTMLInputElement> & { icon: IconName; invalid?: boolean }) {
  return (
    <div className="relative">
      <Icon name={icon} className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input {...props} className={`${inputClass(invalid)} pl-10`} />
    </div>
  );
}

// «код» на екрані ноутбука: [відступ, [[довжина, колір], ...]]
const CODE_LINES: Array<[number, Array<[number, string]>]> = [
  [0, [[56, '#f4a261'], [92, '#8ecae6']]],
  [0, [[40, '#c77dff'], [118, '#4cd7a0'], [48, '#f4a261']]],
  [24, [[104, '#8ecae6']]],
  [24, [[70, '#ffd166'], [84, '#4cd7a0']]],
  [48, [[132, '#c77dff']]],
  [24, [[52, '#f4a261'], [62, '#8ecae6'], [72, '#ffd166']]],
  [0, [[92, '#4cd7a0'], [42, '#c77dff']]],
  [0, [[64, '#8ecae6']]],
];

function HeroIllustration() {
  // width/height задають власний розмір SVG, щоб він не розтягувався, навіть якщо CSS не підвантажився
  return (
    <svg width="580" height="440" viewBox="0 0 580 440" className="block h-auto w-full max-w-[600px]" role="img" aria-label="Ноутбук з кодом на екрані">
      <defs>
        <linearGradient id="cs-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#93abf4" />
          <stop offset="1" stopColor="#6786e8" />
        </linearGradient>
        <linearGradient id="cs-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2c3147" />
          <stop offset="1" stopColor="#161a2a" />
        </linearGradient>
        <pattern id="cs-keys" width="22" height="13" patternUnits="userSpaceOnUse">
          <rect x="1.5" y="1.5" width="19" height="10" rx="2.5" fill="#dde4f6" />
        </pattern>
      </defs>

      {/* тінь під ноутбуком */}
      <ellipse cx="292" cy="404" rx="240" ry="22" fill="#b8c4e6" opacity="0.35" />
      <ellipse cx="292" cy="398" rx="225" ry="18" fill="#b8c4e6" opacity="0.5" />

      {/* клавіатура */}
      <path d="M62 326h456l36 52q4 9-8 9H34q-12 0-8-9z" fill="#f1f4fc" stroke="#d6ddf1" />
      <rect x="92" y="338" width="396" height="26" fill="url(#cs-keys)" />
      <rect x="248" y="368" width="84" height="12" rx="6" fill="#e0e6f6" />

      {/* кришка й екран */}
      <rect x="82" y="50" width="416" height="282" rx="26" fill="url(#cs-frame)" />
      <rect x="102" y="70" width="376" height="242" rx="14" fill="url(#cs-screen)" />
      <circle cx="124" cy="92" r="5" fill="#ff6b6b" />
      <circle cx="142" cy="92" r="5" fill="#ffd166" />
      <circle cx="160" cy="92" r="5" fill="#4cd7a0" />
      {CODE_LINES.map(([indent, segments], row) => {
        let x = 124 + indent;
        return (
          <g key={row}>
            {segments.map(([width, color], index) => {
              const rect = <rect key={index} x={x} y={118 + row * 22} width={width} height={9} rx={4.5} fill={color} opacity={0.92} />;
              x += width + 9;
              return rect;
            })}
          </g>
        );
      })}

      {/* картки навколо ноутбука */}
      <g transform="translate(468 8)">
        <rect width="84" height="84" rx="22" fill="#fff" opacity="0.85" stroke="#dce4f8" />
        <path d="M24 56h34a13 13 0 0 0 1-26 17 17 0 0 0-32-3 14 14 0 0 0-3 29z" fill="#8aa4ee" />
      </g>
      <g transform="translate(6 156)">
        <rect width="92" height="92" rx="24" fill="#fff" opacity="0.8" stroke="#dce4f8" />
        <circle cx="46" cy="46" r="22" fill="#e1e8fc" />
        <path d="M40 35l20 11-20 11z" fill="#5f7de8" />
      </g>
      <g transform="translate(486 296)">
        <rect width="74" height="74" rx="20" fill="#fff" opacity="0.85" stroke="#dce4f8" />
        <text x="37" y="46" textAnchor="middle" fontFamily="JetBrains Mono Variable, monospace" fontSize="22" fontWeight="700" fill="#5f7de8">{'{;}'}</text>
      </g>
      <g transform="rotate(-36 80 70)">
        <rect x="14" y="62" width="120" height="13" rx="6.5" fill="#8aa4ee" />
        <path d="M134 62l20 6.5-20 6.5z" fill="#f2d7ae" />
      </g>
    </svg>
  );
}

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', role: 'STUDENT' as 'STUDENT' | 'TEACHER' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // якщо вже увійшли — повертаємось туди, звідки перекинуло на логін
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;

  const setField = (name: keyof typeof form, value: string): void => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  const switchMode = (next: Mode): void => {
    setMode(next);
    setErrors({});
    setServerError(null);
  };

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setServerError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const parsed = loginSchema.safeParse(form);
        if (!parsed.success) {
          setErrors(fieldErrors(parsed.error));
          return;
        }
        setErrors({});
        await login(parsed.data.email, parsed.data.password);
      } else {
        const parsed = registerSchema.safeParse(form);
        if (!parsed.success) {
          setErrors(fieldErrors(parsed.error));
          return;
        }
        setErrors({});
        await register({ name: parsed.data.name, email: parsed.data.email, password: parsed.data.password, role: parsed.data.role });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
        setErrors(serverFieldErrors(error.details));
      } else {
        setServerError('Невідома помилка, спробуйте ще раз');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#e7ebf6] p-3 sm:p-6 lg:p-8">
      {/* Картка без overflow-hidden: закруглення має кожна колонка окремо */}
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-[1280px] rounded-[28px] bg-white shadow-panel sm:min-h-[calc(100vh-3rem)] lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[minmax(380px,5fr)_7fr]">
        {/* ліворуч: форма */}
        <section className="flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-12 xl:px-16">
          {/* на широких екранах логотип не потрібен: назва є в заголовку */}
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>

          <div className="mx-auto w-full max-w-sm">
            <h1 className="text-[44px] font-extrabold leading-none tracking-tight text-slate-900">CodeSphere</h1>
            <p className="mt-3 text-lg font-semibold leading-snug text-slate-600">Перевірка лабораторних робіт з програмування</p>

            <h2 className="mt-9 text-xl font-bold text-slate-900">{mode === 'login' ? 'Вхід' : 'Реєстрація'}</h2>

            <form onSubmit={(event) => void submit(event)} noValidate className="mt-5 space-y-4">
              {serverError ? <Alert>{serverError}</Alert> : null}

              {mode === 'register' ? (
                <>
                  <Field label="Ім’я та прізвище" htmlFor="name" error={errors.name}>
                    <IconInput id="name" icon="user" autoComplete="name" placeholder="Іван Петренко" value={form.name} invalid={!!errors.name} onChange={(e) => setField('name', e.target.value)} />
                  </Field>
                  <Field label="Роль" error={errors.role}>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Роль">
                      {([['STUDENT', 'Студент'], ['TEACHER', 'Викладач']] as const).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={form.role === value}
                          onClick={() => setField('role', value)}
                          className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${form.role === value ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </Field>
                </>
              ) : null}

              <Field label="Електронна пошта" htmlFor="email" error={errors.email}>
                <IconInput id="email" type="email" icon="mail" autoComplete="email" placeholder="name@example.com" value={form.email} invalid={!!errors.email} onChange={(e) => setField('email', e.target.value)} />
              </Field>
              <Field label="Пароль" htmlFor="password" error={errors.password} hint={mode === 'register' ? 'Мінімум 8 символів, літера та цифра' : undefined}>
                <IconInput id="password" type="password" icon="lock" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Пароль" value={form.password} invalid={!!errors.password} onChange={(e) => setField('password', e.target.value)} />
              </Field>
              {mode === 'register' ? (
                <Field label="Повторіть пароль" htmlFor="confirm" error={errors.confirm}>
                  <IconInput id="confirm" type="password" icon="lock" autoComplete="new-password" placeholder="Пароль ще раз" value={form.confirm} invalid={!!errors.confirm} onChange={(e) => setField('confirm', e.target.value)} />
                </Field>
              ) : null}

              <Button type="submit" loading={busy} className="w-full !rounded-full !py-3">
                {mode === 'login' ? 'Увійти' : 'Зареєструватися'}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-500">
              {mode === 'login' ? 'Немає акаунта?' : 'Вже є акаунт?'}{' '}
              <button type="button" onClick={() => switchMode(mode === 'login' ? 'register' : 'login')} className="font-bold text-brand-600 hover:underline">
                {mode === 'login' ? 'Зареєструватися' : 'Увійти'}
              </button>
            </p>

            {mode === 'login' ? (
              <div className="mt-8 rounded-2xl border border-dashed border-slate-200 p-3">
                <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">Тестові акаунти</p>
                <div className="grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => {
                        setForm((current) => ({ ...current, email: account.email, password: account.password }));
                        setErrors({});
                        setServerError(null);
                      }}
                      className="rounded-lg bg-slate-50 px-2 py-2 text-xs font-bold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
                    >
                      {account.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* праворуч: ілюстрація (лише від lg) */}
        <aside className="hidden rounded-r-[28px] lg:flex lg:flex-col" style={ASIDE_STYLE}>
          {/* перемикач режиму: дві короткі кнопки, у кут не впирається навіть на вузькому вікні */}
          <div className="flex justify-end p-6 xl:p-8">
            <div role="group" aria-label="Режим форми" className="inline-flex rounded-full bg-white/70 p-1 text-sm font-semibold">
              {(['login', 'register'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={mode === item}
                  onClick={() => switchMode(item)}
                  className={`rounded-full px-5 py-2 transition ${mode === item ? 'bg-brand-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {item === 'login' ? 'Вхід' : 'Реєстрація'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center px-8 pb-12">
            <HeroIllustration />
          </div>
        </aside>
      </div>
    </div>
  );
}
