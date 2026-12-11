/**
 * Головна сторінка після входу (рис. 4.2 ТЗ): картки з показниками, фільтри й таблиця.
 * Студент бачить свої роботи та спроби, викладач і адмін — лабораторні та рішення студентів.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { PageHeading, PageShell } from '../components/Layout';
import { Alert, Badge, Button, Card, EmptyState, Icon, inputClass, MetricCard, ProgressBar, Spinner, Tabs } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { deadlineState, formatDate, formatDateTime, LANGUAGE_LABEL, percent, submissionVerdict } from '../lib/format';
import type { DashboardData, Language, StaffDashboard, StaffLabRow, StudentDashboard, StudentLabRow, StudentRecentItem, SubmissionListItem } from '../lib/types';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.get<DashboardData>('/dashboard'));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);


  return (
    <PageShell>
      {error ? <Alert className="mb-4">{error}</Alert> : null}
      {!data && !error ? (
        <div className="grid place-items-center py-24 text-brand-500"><Spinner className="h-8 w-8" /></div>
      ) : null}
      {data && data.role === 'STUDENT' ? <StudentView data={data} /> : null}
      {data && data.role !== 'STUDENT' ? <StaffView data={data} onReload={load} /> : null}
    </PageShell>
  );
}

// спільне для обох ролей
function LanguageChips({ languages }: { languages: Language[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {languages.map((language) => (
        <span key={language} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">{LANGUAGE_LABEL[language]}</span>
      ))}
    </span>
  );
}

function DeadlineCell({ deadline }: { deadline: string | null }) {
  const state = deadlineState(deadline);
  return (
    <div className="leading-tight">
      <p className="font-semibold text-slate-800">{formatDate(deadline)}</p>
      <Badge tone={state.tone} className="mt-1">{state.label}</Badge>
    </div>
  );
}

function ScoreCell({ score, max }: { score: number; max: number }) {
  const value = percent(score, max);
  return (
    <div className="min-w-[110px]">
      <p className="text-[13px] font-bold text-slate-800">{score}<span className="font-medium text-slate-400"> / {max}</span></p>
      <ProgressBar value={value} className="mt-1.5" />
    </div>
  );
}

function VerdictBadge({ item }: { item: { status: SubmissionListItem['status']; score: number; maxScore: number } }) {
  const verdict = submissionVerdict(item);
  return <Badge tone={verdict.tone}>{verdict.label}</Badge>;
}

function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

// студент
function StudentView({ data }: { data: StudentDashboard }) {
  const [tab, setTab] = useState<'labs' | 'attempts'>('labs');
  const [search, setSearch] = useState('');
  const [progress, setProgress] = useState<'all' | 'todo' | 'done'>('all');

  const labs = useMemo(
    () =>
      data.labs.filter((lab) => {
        if (search && !lab.title.toLowerCase().includes(search.toLowerCase())) return false;
        if (progress === 'todo') return !lab.solved;
        if (progress === 'done') return lab.solved;
        return true;
      }),
    [data.labs, search, progress],
  );

  const attempts = useMemo(
    () => data.recent.filter((item) => !search || item.lab.title.toLowerCase().includes(search.toLowerCase())),
    [data.recent, search],
  );

  const labColumns: Column<StudentLabRow>[] = [
    {
      key: 'title',
      header: 'Лабораторна робота',
      sortValue: (row) => row.title,
      render: (row) => (
        <div className="min-w-[200px]">
          <Link to={`/labs/${row.id}`} className="font-bold text-slate-900 hover:text-brand-600">{row.title}</Link>
          <div className="mt-1"><LanguageChips languages={row.languages} /></div>
        </div>
      ),
    },
    { key: 'deadline', header: 'Дедлайн', sortValue: (row) => (row.deadline ? new Date(row.deadline).getTime() : null), render: (row) => <DeadlineCell deadline={row.deadline} /> },
    {
      key: 'limits',
      header: 'Ліміти',
      render: (row) => (
        <div className="space-y-0.5 text-[13px] text-slate-600">
          <p className="flex items-center gap-1.5"><Icon name="clock" className="h-3.5 w-3.5 text-slate-400" />{row.timeLimitMs} мс</p>
          <p className="flex items-center gap-1.5"><Icon name="cpu" className="h-3.5 w-3.5 text-slate-400" />{row.memoryLimitMb} МБ</p>
        </div>
      ),
    },
    { key: 'score', header: 'Мій результат', sortValue: (row) => percent(row.bestScore, row.totalPoints), render: (row) => <ScoreCell score={row.bestScore} max={row.totalPoints} /> },
    {
      key: 'status',
      header: 'Статус',
      render: (row) =>
        row.solved ? <Badge tone="ok">Зараховано</Badge> : row.attempts === 0 ? <Badge tone="muted">Не розпочато</Badge> : <Badge tone="info">Спроб: {row.attempts}</Badge>,
    },
    {
      key: 'action',
      header: '',
      className: 'text-right',
      render: (row) => (
        <Link to={`/labs/${row.id}`}>
          <Button size="sm" variant={row.attempts === 0 ? 'primary' : 'secondary'}>{row.attempts === 0 ? 'Почати' : 'Відкрити'}</Button>
        </Link>
      ),
    },
  ];

  const attemptColumns: Column<StudentRecentItem>[] = [
    { key: 'date', header: 'Дата', sortValue: (row) => new Date(row.createdAt).getTime(), render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{formatDateTime(row.createdAt)}</span> },
    { key: 'lab', header: 'Лабораторна', sortValue: (row) => row.lab.title, render: (row) => <Link to={`/labs/${row.labId}`} className="font-bold text-slate-900 hover:text-brand-600">{row.lab.title}</Link> },
    { key: 'language', header: 'Мова', render: (row) => <span className="font-mono text-xs font-semibold text-slate-600">{LANGUAGE_LABEL[row.language]}</span> },
    { key: 'verdict', header: 'Результат', render: (row) => <VerdictBadge item={row} /> },
    { key: 'score', header: 'Бали', sortValue: (row) => percent(row.score, row.maxScore), render: (row) => <ScoreCell score={row.score} max={row.maxScore} /> },
    { key: 'action', header: '', className: 'text-right', render: (row) => <Link to={`/submissions/${row.id}`} className="text-[13px] font-bold text-brand-600 hover:underline">Звіт</Link> },
  ];

  const { metrics } = data;
  return (
    <>
      <PageHeading title="Мої лабораторні" subtitle="Дедлайни, ліміти та результати перевірки" />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Доступні роботи" value={metrics.availableLabs} icon="book" accent="brand" />
        <MetricCard label="Зараховано" value={`${metrics.solvedLabs}/${metrics.availableLabs}`} icon="check" accent="emerald" bar={percent(metrics.solvedLabs, metrics.availableLabs)} />
        <MetricCard label="Надіслано спроб" value={metrics.attempts} icon="send" accent="violet" />
        <MetricCard label="Середній результат" value={`${metrics.avgScorePct}%`} icon="activity" accent="amber" bar={metrics.avgScorePct} />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <Tabs value={tab} onChange={setTab} options={[{ value: 'labs', label: 'Лабораторні роботи', count: data.labs.length }, { value: 'attempts', label: 'Мої спроби', count: data.recent.length }]} />
          <FilterBar>
            <input aria-label="Пошук за назвою" className={`${inputClass()} !w-56`} placeholder="Пошук за назвою…" value={search} onChange={(e) => setSearch(e.target.value)} />
            {tab === 'labs' ? (
              <select aria-label="Фільтр за прогресом" className={`${inputClass()} !w-44`} value={progress} onChange={(e) => setProgress(e.target.value as typeof progress)}>
                <option value="all">Усі роботи</option>
                <option value="todo">Не зараховані</option>
                <option value="done">Зараховані</option>
              </select>
            ) : null}
          </FilterBar>
        </div>
        {tab === 'labs' ? (
          <DataTable columns={labColumns} rows={labs} rowKey={(row) => row.id} empty={<EmptyState title="Нічого не знайдено" text="Спробуйте інший пошук або фільтр." />} />
        ) : (
          <DataTable columns={attemptColumns} rows={attempts} rowKey={(row) => row.id} initialSort={{ key: 'date', dir: 'desc' }} empty={<EmptyState title="Спроб ще не було" text="Відкрийте лабораторну й надішліть рішення." />} />
        )}
      </Card>
    </>
  );
}

// викладач / адміністратор
function StaffView({ data, onReload }: { data: StaffDashboard; onReload: () => Promise<void> }) {
  const [tab, setTab] = useState<'labs' | 'submissions'>('labs');
  const [search, setSearch] = useState('');
  const [labFilter, setLabFilter] = useState<'all' | number>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'partial' | 'failed' | 'compile'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const labs = useMemo(() => data.labs.filter((lab) => !search || lab.title.toLowerCase().includes(search.toLowerCase())), [data.labs, search]);

  const submissions = useMemo(
    () =>
      data.recent.filter((item) => {
        if (labFilter !== 'all' && item.lab.id !== labFilter) return false;
        if (search) {
          const needle = search.toLowerCase();
          if (!item.user.name.toLowerCase().includes(needle) && !item.user.email.toLowerCase().includes(needle) && !item.lab.title.toLowerCase().includes(needle)) return false;
        }
        const verdict = submissionVerdict(item).label;
        if (statusFilter === 'passed') return verdict === 'Зараховано';
        if (statusFilter === 'partial') return verdict === 'Частково';
        if (statusFilter === 'failed') return verdict === 'Не пройдено';
        if (statusFilter === 'compile') return item.status === 'COMPILATION_ERROR';
        return true;
      }),
    [data.recent, labFilter, statusFilter, search],
  );

  const removeLab = async (lab: StaffLabRow): Promise<void> => {
    if (!window.confirm(`Видалити лабораторну «${lab.title}»?\nРазом з нею видаляться тест-кейси та всі рішення студентів.`)) return;
    setActionError(null);
    try {
      await api.delete(`/labs/${lab.id}`);
      await onReload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  const iconLink = 'grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-brand-600';

  const labColumns: Column<StaffLabRow>[] = [
    {
      key: 'title',
      header: 'Лабораторна робота',
      sortValue: (row) => row.title,
      render: (row) => (
        <div className="min-w-[200px]">
          <Link to={`/labs/${row.id}/edit`} className="font-bold text-slate-900 hover:text-brand-600">{row.title}</Link>
          <div className="mt-1"><LanguageChips languages={row.languages} /></div>
        </div>
      ),
    },
    { key: 'deadline', header: 'Дедлайн', sortValue: (row) => (row.deadline ? new Date(row.deadline).getTime() : null), render: (row) => <DeadlineCell deadline={row.deadline} /> },
    { key: 'limits', header: 'Ліміти', render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{row.timeLimitMs} мс · {row.memoryLimitMb} МБ</span> },
    { key: 'tests', header: 'Тести', sortValue: (row) => row.publicTests + row.privateTests, render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{row.publicTests} публ. / {row.privateTests} прив.</span> },
    { key: 'activity', header: 'Активність', sortValue: (row) => row.submissionsCount, render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{row.studentsCount} студ. · {row.submissionsCount} рішень</span> },
    { key: 'avg', header: 'Середній бал', sortValue: (row) => row.avgScorePct, render: (row) => (<div className="min-w-[100px]"><p className="text-[13px] font-bold text-slate-800">{row.avgScorePct}%</p><ProgressBar value={row.avgScorePct} className="mt-1.5" /></div>) },
    { key: 'published', header: 'Стан', render: (row) => (row.published ? <Badge tone="ok">Опубліковано</Badge> : <Badge tone="muted">Чернетка</Badge>) },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-0.5">
          <Link to={`/labs/${row.id}`} className={iconLink} title="Відкрити як студент" aria-label="Відкрити як студент"><Icon name="eye" /></Link>
          <Link to={`/labs/${row.id}/edit`} className={iconLink} title="Редагувати" aria-label="Редагувати"><Icon name="edit" /></Link>
          <Link to={`/results?lab=${row.id}`} className={iconLink} title="Результати" aria-label="Результати"><Icon name="bar-chart" /></Link>
          <button type="button" onClick={() => void removeLab(row)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600" title="Видалити" aria-label="Видалити лабораторну"><Icon name="trash" /></button>
        </div>
      ),
    },
  ];

  const submissionColumns: Column<SubmissionListItem>[] = [
    { key: 'date', header: 'Дата', sortValue: (row) => new Date(row.createdAt).getTime(), render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{formatDateTime(row.createdAt)}</span> },
    { key: 'student', header: 'Студент', sortValue: (row) => row.user.name, render: (row) => (<div className="leading-tight"><p className="font-bold text-slate-900">{row.user.name}</p><p className="text-xs text-slate-500">{row.user.email}</p></div>) },
    { key: 'lab', header: 'Лабораторна', sortValue: (row) => row.lab.title, render: (row) => <span className="text-[13px] text-slate-700">{row.lab.title}</span> },
    { key: 'language', header: 'Мова', render: (row) => <span className="font-mono text-xs font-semibold text-slate-600">{LANGUAGE_LABEL[row.language]}</span> },
    { key: 'verdict', header: 'Результат', render: (row) => <VerdictBadge item={row} /> },
    { key: 'score', header: 'Бали', sortValue: (row) => percent(row.score, row.maxScore), render: (row) => <ScoreCell score={row.score} max={row.maxScore} /> },
    { key: 'action', header: '', className: 'text-right', render: (row) => <Link to={`/submissions/${row.id}`} className="whitespace-nowrap text-[13px] font-bold text-brand-600 hover:underline">Код і звіт</Link> },
  ];

  const { metrics } = data;
  return (
    <>
      <PageHeading
        title={data.role === 'ADMIN' ? 'Усі лабораторні' : 'Лабораторні роботи'}
        subtitle="Тест-кейси, ліміти та рішення студентів"
        actions={
          <>
            <Link to="/results"><Button variant="secondary" icon="download">Відомість</Button></Link>
            <Link to="/labs/new"><Button icon="plus">Створити лабораторну</Button></Link>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard label="Лабораторні роботи" value={metrics.labs} icon="book" accent="brand" />
        <MetricCard label="Студентів із рішеннями" value={metrics.students} icon="users" accent="sky" />
        <MetricCard label="Надіслано рішень" value={metrics.submissions} icon="send" accent="violet" />
        <MetricCard label="Середній бал" value={`${metrics.avgScorePct}%`} icon="activity" accent="amber" bar={metrics.avgScorePct} />
        <MetricCard label="Здано на 100%" value={`${metrics.passRatePct}%`} icon="check" accent="emerald" bar={metrics.passRatePct} />
      </div>

      {actionError ? <Alert className="mb-4">{actionError}</Alert> : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <Tabs value={tab} onChange={setTab} options={[{ value: 'labs', label: 'Лабораторні роботи', count: data.labs.length }, { value: 'submissions', label: 'Рішення студентів', count: data.recent.length }]} />
          <FilterBar>
            <input aria-label="Пошук" className={`${inputClass()} !w-56`} placeholder={tab === 'labs' ? 'Пошук за назвою…' : 'Студент, email або робота…'} value={search} onChange={(e) => setSearch(e.target.value)} />
            {tab === 'submissions' ? (
              <>
                <select aria-label="Фільтр за лабораторною" className={`${inputClass()} !w-52`} value={String(labFilter)} onChange={(e) => setLabFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
                  <option value="all">Усі лабораторні</option>
                  {data.labs.map((lab) => <option key={lab.id} value={lab.id}>{lab.title}</option>)}
                </select>
                <select aria-label="Фільтр за результатом" className={`${inputClass()} !w-44`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                  <option value="all">Усі результати</option>
                  <option value="passed">Зараховано</option>
                  <option value="partial">Частково</option>
                  <option value="failed">Не пройдено</option>
                  <option value="compile">Помилка компіляції</option>
                </select>
              </>
            ) : null}
          </FilterBar>
        </div>
        {tab === 'labs' ? (
          <DataTable columns={labColumns} rows={labs} rowKey={(row) => row.id} empty={<EmptyState title="Лабораторних ще немає" text="Створіть лабораторну й додайте до неї тест-кейси." action={<Link to="/labs/new"><Button icon="plus">Створити лабораторну</Button></Link>} />} />
        ) : (
          <DataTable columns={submissionColumns} rows={submissions} rowKey={(row) => row.id} initialSort={{ key: 'date', dir: 'desc' }} empty={<EmptyState title="Рішень не знайдено" text="Змініть фільтри або зачекайте на перші рішення." />} />
        )}
      </Card>
    </>
  );
}
