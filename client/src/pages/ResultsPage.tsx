/**
 * Зведена таблиця результатів («відомість») та перегляд усіх надісланих рішень.
 * Доступна викладачеві та адміністратору; підтримує експорт у CSV і JSON (п. 4.1.2.4 ТЗ).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { PageHeading, PageShell } from '../components/Layout';
import { Alert, Badge, Button, Card, EmptyState, inputClass, ProgressBar, Spinner, Tabs } from '../components/ui';
import { api, downloadFile, errorMessage } from '../lib/api';
import { formatDateTime, LANGUAGE_LABEL, submissionVerdict } from '../lib/format';
import type { LabSummary, ResultRow, ResultsResponse, SubmissionListItem } from '../lib/types';

export default function ResultsPage() {
  const [params, setParams] = useSearchParams();
  const labFilter = params.get('lab') ?? 'all';

  const [tab, setTab] = useState<'summary' | 'submissions'>('summary');
  const [labs, setLabs] = useState<LabSummary[]>([]);
  const [results, setResults] = useState<ResultsResponse | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [search, setSearch] = useState('');
  const [onlySubmitted, setOnlySubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null);

  // Список лабораторних для фільтра (завантажується один раз)
  useEffect(() => {
    api.get<LabSummary[]>('/labs').then(setLabs).catch(() => undefined);
  }, []);

  // Відомість і рішення за поточним фільтром
  useEffect(() => {
    let cancelled = false;
    setResults(null);
    setError(null);
    const labQuery = labFilter === 'all' ? '' : `labId=${labFilter}`;
    Promise.all([
      api.get<ResultsResponse>(`/results${labQuery ? `?${labQuery}` : ''}`),
      api.get<SubmissionListItem[]>(`/submissions?${labQuery ? `${labQuery}&` : ''}limit=500`),
    ])
      .then(([resultsResponse, submissionsResponse]) => {
        if (cancelled) return;
        setResults(resultsResponse);
        setSubmissions(submissionsResponse);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [labFilter]);

  const exportFile = async (format: 'csv' | 'json'): Promise<void> => {
    setExporting(format);
    try {
      await downloadFile(`/results/export?format=${format}${labFilter === 'all' ? '' : `&labId=${labFilter}`}`, `codesphere-results.${format}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setExporting(null);
    }
  };

  const rows = useMemo(() => {
    if (!results) return [];
    const needle = search.trim().toLowerCase();
    return results.rows.filter((row) => {
      if (onlySubmitted && row.attempts === 0) return false;
      if (!needle) return true;
      return row.studentName.toLowerCase().includes(needle) || row.studentEmail.toLowerCase().includes(needle);
    });
  }, [results, search, onlySubmitted]);

  const filteredSubmissions = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return submissions.filter((item) => !needle || item.user.name.toLowerCase().includes(needle) || item.user.email.toLowerCase().includes(needle));
  }, [submissions, search]);

  const submittedRows = rows.filter((row) => row.attempts > 0);
  const averagePct = submittedRows.length > 0 ? Math.round(submittedRows.reduce((sum, row) => sum + row.percent, 0) / submittedRows.length) : 0;

  const summaryColumns: Column<ResultRow>[] = [
    { key: 'student', header: 'Студент', sortValue: (row) => row.studentName, render: (row) => (<div className="leading-tight"><p className="font-bold text-slate-900">{row.studentName}</p><p className="text-xs text-slate-500">{row.studentEmail}</p></div>) },
    { key: 'lab', header: 'Лабораторна', sortValue: (row) => row.labTitle, render: (row) => <span className="text-[13px] text-slate-700">{row.labTitle}</span> },
    { key: 'attempts', header: 'Спроб', sortValue: (row) => row.attempts, render: (row) => <span className="font-semibold text-slate-700">{row.attempts}</span> },
    { key: 'score', header: 'Найкращий бал', sortValue: (row) => row.bestScore, render: (row) => (<div className="min-w-[120px]"><p className="text-[13px] font-bold text-slate-800">{row.bestScore}<span className="font-medium text-slate-400"> / {row.maxScore}</span></p><ProgressBar value={row.percent} className="mt-1.5" /></div>) },
    { key: 'percent', header: '%', sortValue: (row) => row.percent, render: (row) => (row.attempts === 0 ? <Badge tone="muted">Не здано</Badge> : <span className="font-bold text-slate-800">{row.percent}%</span>) },
    { key: 'last', header: 'Остання спроба', sortValue: (row) => (row.lastSubmittedAt ? new Date(row.lastSubmittedAt).getTime() : null), render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{formatDateTime(row.lastSubmittedAt)}</span> },
    { key: 'action', header: '', className: 'text-right', render: (row) => (row.bestSubmissionId ? <Link to={`/submissions/${row.bestSubmissionId}`} className="whitespace-nowrap text-[13px] font-bold text-brand-600 hover:underline">Найкраще рішення</Link> : null) },
  ];

  const submissionColumns: Column<SubmissionListItem>[] = [
    { key: 'date', header: 'Дата', sortValue: (row) => new Date(row.createdAt).getTime(), render: (row) => <span className="whitespace-nowrap text-[13px] text-slate-600">{formatDateTime(row.createdAt)}</span> },
    { key: 'student', header: 'Студент', sortValue: (row) => row.user.name, render: (row) => (<div className="leading-tight"><p className="font-bold text-slate-900">{row.user.name}</p><p className="text-xs text-slate-500">{row.user.email}</p></div>) },
    { key: 'lab', header: 'Лабораторна', sortValue: (row) => row.lab.title, render: (row) => <span className="text-[13px] text-slate-700">{row.lab.title}</span> },
    { key: 'language', header: 'Мова', render: (row) => <span className="font-mono text-xs font-semibold text-slate-600">{LANGUAGE_LABEL[row.language]}</span> },
    { key: 'verdict', header: 'Результат', render: (row) => { const v = submissionVerdict(row); return <Badge tone={v.tone}>{v.label}</Badge>; } },
    { key: 'score', header: 'Бали', sortValue: (row) => row.score, render: (row) => <span className="font-bold text-slate-800">{row.score}<span className="font-medium text-slate-400"> / {row.maxScore}</span></span> },
    { key: 'action', header: '', className: 'text-right', render: (row) => <Link to={`/submissions/${row.id}`} className="whitespace-nowrap text-[13px] font-bold text-brand-600 hover:underline">Код і звіт</Link> },
  ];

  return (
    <PageShell>
      <PageHeading
        title="Результати студентів"
        subtitle="Зведена відомість за найкращими спробами та повний перелік надісланих рішень"
        actions={
          <>
            <Button variant="secondary" icon="download" loading={exporting === 'csv'} onClick={() => void exportFile('csv')}>Експорт CSV</Button>
            <Button variant="secondary" icon="download" loading={exporting === 'json'} onClick={() => void exportFile('json')}>Експорт JSON</Button>
          </>
        }
      />

      {error ? <Alert className="mb-4">{error}</Alert> : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <Tabs value={tab} onChange={setTab} options={[{ value: 'summary', label: 'Зведена таблиця', count: rows.length }, { value: 'submissions', label: 'Усі рішення', count: filteredSubmissions.length }]} />
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Лабораторна" className={`${inputClass()} !w-60`} value={labFilter} onChange={(e) => setParams(e.target.value === 'all' ? {} : { lab: e.target.value })}>
              <option value="all">Усі лабораторні</option>
              {labs.map((lab) => <option key={lab.id} value={lab.id}>{lab.title}</option>)}
            </select>
            <input aria-label="Пошук студента" className={`${inputClass()} !w-52`} placeholder="Студент або email…" value={search} onChange={(e) => setSearch(e.target.value)} />
            {tab === 'summary' ? (
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-600">
                <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600" checked={onlySubmitted} onChange={(e) => setOnlySubmitted(e.target.checked)} />
                Лише здані
              </label>
            ) : null}
          </div>
        </div>

        {tab === 'summary' && results ? (
          <p className="border-b border-slate-100 px-4 py-2.5 text-xs font-medium text-slate-500">
            Записів: {rows.length} · здано: {submittedRows.length} · середній результат серед здавших: <span className="font-bold text-slate-700">{averagePct}%</span>
          </p>
        ) : null}

        {!results && !error ? (
          <div className="grid place-items-center py-20 text-brand-500"><Spinner className="h-7 w-7" /></div>
        ) : tab === 'summary' ? (
          <DataTable columns={summaryColumns} rows={rows} rowKey={(row) => `${row.studentId}:${row.labId}`} pageSize={20} empty={<EmptyState title="Даних для відомості немає" text="Зареєстровані студенти та лабораторні з’являться тут автоматично." />} />
        ) : (
          <DataTable columns={submissionColumns} rows={filteredSubmissions} rowKey={(row) => row.id} pageSize={20} initialSort={{ key: 'date', dir: 'desc' }} empty={<EmptyState title="Рішень не знайдено" />} />
        )}
      </Card>
    </PageShell>
  );
}
