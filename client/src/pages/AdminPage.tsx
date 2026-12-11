/**
 * Адмін-панель (п. 4.1.2.5 ТЗ): користувачі (ролі, блокування, видалення)
 * і моніторинг (БД, Docker, образи sandbox, черга перевірок, лічильники).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { PageHeading, PageShell } from '../components/Layout';
import { Alert, Badge, Button, Card, EmptyState, Icon, inputClass, MetricCard, Spinner, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatDate, ROLE_LABEL, SUBMISSION_STATUS } from '../lib/format';
import type { AdminStats, AdminUser, Role, User } from '../lib/types';

type Message = { kind: 'success' | 'error'; text: string } | null;

export default function AdminPage() {
  const [tab, setTab] = useState<'users' | 'monitoring'>('users');
  return (
    <PageShell>
      <PageHeading title="Адмін-панель" subtitle="Користувачі та стан сервісу" actions={<Tabs value={tab} onChange={setTab} options={[{ value: 'users', label: 'Користувачі' }, { value: 'monitoring', label: 'Моніторинг' }]} />} />
      {tab === 'users' ? <UsersTab /> : <MonitoringTab />}
    </PageShell>
  );
}

// користувачі
function UsersTab() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const load = useCallback(async () => {
    try {
      setUsers(await api.get<AdminUser[]>('/admin/users'));
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patchUser = async (target: AdminUser, patch: { role?: Role; blocked?: boolean }): Promise<void> => {
    setBusyId(target.id);
    setMessage(null);
    try {
      const updated = await api.patch<User>(`/admin/users/${target.id}`, patch);
      setUsers((list) => list?.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) ?? null);
      setMessage({ kind: 'success', text: `Зміни для ${target.email} збережено` });
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    } finally {
      setBusyId(null);
    }
  };

  const removeUser = async (target: AdminUser): Promise<void> => {
    const warning = target.labs > 0 ? `\nУВАГА: буде видалено і ${target.labs} його лабораторних разом з усіма рішеннями студентів.` : '';
    if (!window.confirm(`Видалити акаунт ${target.email}?\nУсі його рішення, чернетки та сесії буде видалено безповоротно.${warning}`)) return;
    setBusyId(target.id);
    setMessage(null);
    try {
      await api.delete(`/admin/users/${target.id}`);
      setUsers((list) => list?.filter((item) => item.id !== target.id) ?? null);
      setMessage({ kind: 'success', text: `Акаунт ${target.email} видалено` });
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    } finally {
      setBusyId(null);
    }
  };

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (users ?? []).filter((item) => {
      if (roleFilter !== 'all' && item.role !== roleFilter) return false;
      return !needle || item.name.toLowerCase().includes(needle) || item.email.toLowerCase().includes(needle);
    });
  }, [users, search, roleFilter]);

  const columns: Column<AdminUser>[] = [
    { key: 'user', header: 'Користувач', sortValue: (row) => row.name, render: (row) => (<div className="min-w-[180px] leading-tight"><p className="font-bold text-slate-900">{row.name}{row.id === me?.id ? <span className="ml-2 text-xs font-semibold text-brand-600">(ви)</span> : null}</p><p className="text-xs text-slate-500">{row.email}</p></div>) },
    {
      key: 'role',
      header: 'Роль',
      sortValue: (row) => row.role,
      render: (row) => (
        <select aria-label={`Роль ${row.email}`} value={row.role} disabled={row.id === me?.id || busyId === row.id} onChange={(e) => void patchUser(row, { role: e.target.value as Role })} className={`${inputClass()} !w-40 !py-1.5`}>
          {(['STUDENT', 'TEACHER', 'ADMIN'] as const).map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
        </select>
      ),
    },
    { key: 'status', header: 'Статус', sortValue: (row) => (row.blocked ? 1 : 0), render: (row) => (row.blocked ? <Badge tone="bad">Заблоковано</Badge> : <Badge tone="ok">Активний</Badge>) },
    { key: 'created', header: 'Реєстрація', sortValue: (row) => new Date(row.createdAt).getTime(), render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{formatDate(row.createdAt)}</span> },
    { key: 'activity', header: 'Активність', sortValue: (row) => row.submissions, render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{row.submissions} рішень · {row.labs} лаб.</span> },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (row) => {
        const own = row.id === me?.id;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button size="sm" variant="secondary" icon={row.blocked ? 'check' : 'ban'} disabled={own || busyId === row.id} onClick={() => void patchUser(row, { blocked: !row.blocked })}>{row.blocked ? 'Розблокувати' : 'Заблокувати'}</Button>
            <button type="button" disabled={own || busyId === row.id} onClick={() => void removeUser(row)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Видалити ${row.email}`} title="Видалити акаунт"><Icon name="trash" /></button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      {message ? <Alert kind={message.kind} className="mb-4">{message.text}</Alert> : null}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <p className="text-sm font-semibold text-slate-600">Користувачів: <span className="font-extrabold text-slate-900">{users?.length ?? '…'}</span></p>
          <div className="flex flex-wrap gap-2">
            <input aria-label="Пошук користувача" className={`${inputClass()} !w-56`} placeholder="Ім’я або email…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select aria-label="Фільтр за роллю" className={`${inputClass()} !w-44`} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)}>
              <option value="all">Усі ролі</option>
              <option value="STUDENT">Студенти</option>
              <option value="TEACHER">Викладачі</option>
              <option value="ADMIN">Адміністратори</option>
            </select>
          </div>
        </div>
        {!users ? <div className="grid place-items-center py-20 text-brand-500"><Spinner className="h-7 w-7" /></div> : <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} pageSize={15} empty={<EmptyState title="Користувачів не знайдено" />} />}
      </Card>
    </>
  );
}

// моніторинг
function StatusPill({ ok, okText = 'Працює', badText = 'Недоступно' }: { ok: boolean; okText?: string; badText?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-500' : 'bg-rose-500'}`} />
      {ok ? okText : badText}
    </span>
  );
}

function formatUptime(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  return [days ? `${days} д` : '', hours ? `${hours} г` : '', `${minutes} хв`].filter(Boolean).join(' ');
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-bold text-slate-800">{children}</dd>
    </div>
  );
}

function MonitoringTab() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  // оновлюємо кожні 10 с
  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      try {
        const response = await api.get<AdminStats>('/admin/stats');
        if (!cancelled) {
          setStats(response);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (!stats) {
    return error ? <Alert>{error}</Alert> : <div className="grid place-items-center py-24 text-brand-500"><Spinner className="h-8 w-8" /></div>;
  }

  const { counts } = stats;
  const totalUsers = counts ? Object.values(counts.usersByRole).reduce((sum, value) => sum + value, 0) : 0;

  return (
    <>
      {error ? <Alert className="mb-4">Не вдалося оновити дані: {error}</Alert> : null}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Користувачів" value={totalUsers} icon="users" accent="brand" />
        <MetricCard label="Лабораторних" value={counts?.labs ?? '—'} icon="book" accent="violet" />
        <MetricCard label="Перевірок за 24 год" value={counts?.submissionsLast24h ?? '—'} icon="activity" accent="amber" hint={`Усього: ${counts?.submissionsTotal ?? '—'}`} />
        <MetricCard label="Активних сесій" value={counts?.activeSessions ?? '—'} icon="shield" accent="emerald" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold text-slate-900"><Icon name="database" className="h-5 w-5 text-brand-500" />PostgreSQL</h2><StatusPill ok={stats.database.ok} /></div>
          <dl className="divide-y divide-slate-100">
            <Row label="Затримка відповіді">{stats.database.latencyMs !== null ? `${stats.database.latencyMs} мс` : '—'}</Row>
            {stats.database.error ? <Row label="Помилка"><span className="text-rose-600">{stats.database.error}</span></Row> : null}
          </dl>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold text-slate-900"><Icon name="box" className="h-5 w-5 text-brand-500" />Docker-демон</h2><StatusPill ok={stats.docker.ok} badText="Проблема" /></div>
          <dl className="divide-y divide-slate-100">
            <Row label="Версія Engine">{stats.docker.version ?? '—'}</Row>
            <Row label="Активних sandbox-контейнерів">{stats.docker.runningSandboxes}</Row>
            {stats.docker.error ? <Row label="Помилка"><span className="text-rose-600">{stats.docker.error}</span></Row> : null}
          </dl>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold text-slate-900"><Icon name="cpu" className="h-5 w-5 text-brand-500" />Черга перевірок</h2></div>
          <dl className="divide-y divide-slate-100">
            <Row label="Виконується зараз">{stats.queue.running}</Row>
            <Row label="Очікує в черзі">{stats.queue.waiting}</Row>
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 font-extrabold text-slate-900">Sandbox-образи</h2>
          <ul className="space-y-2">
            {stats.docker.images.length === 0 ? <li className="text-sm text-slate-500">Дані недоступні</li> : null}
            {stats.docker.images.map((image) => (
              <li key={image.image} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-mono text-xs text-slate-600">{image.image}</span>
                <StatusPill ok={image.present} okText="Є" badText="Немає" />
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 font-extrabold text-slate-900">Користувачі за ролями</h2>
          <dl className="divide-y divide-slate-100">
            {(['STUDENT', 'TEACHER', 'ADMIN'] as const).map((role) => <Row key={role} label={ROLE_LABEL[role]}>{counts?.usersByRole[role] ?? 0}</Row>)}
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 font-extrabold text-slate-900">Рішення за статусами</h2>
          <div className="flex flex-wrap gap-2">
            {counts && Object.keys(counts.submissionsByStatus).length > 0 ? (
              Object.entries(counts.submissionsByStatus).map(([status, count]) => {
                const meta = SUBMISSION_STATUS[status as keyof typeof SUBMISSION_STATUS];
                return <Badge key={status} tone={meta?.tone ?? 'muted'}>{meta?.label ?? status}: {count}</Badge>;
              })
            ) : (
              <p className="text-sm text-slate-500">Рішень ще немає</p>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 font-extrabold text-slate-900">Сервер застосунку</h2>
        <dl className="grid gap-x-8 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          <Row label="Час роботи">{formatUptime(stats.server.uptimeSec)}</Row>
          <Row label="Пам’ять (RSS)">{stats.server.rssMb} МБ</Row>
          <Row label="Навантаження (1/5/15 хв)">{stats.server.loadAvg.join(' / ')}</Row>
          <Row label="Node.js">{stats.server.node}</Row>
        </dl>
        <p className="mt-3 text-xs text-slate-400">Оновлено {new Date(stats.time).toLocaleTimeString('uk-UA')} · автооновлення кожні 10 с</p>
      </Card>
    </>
  );
}
