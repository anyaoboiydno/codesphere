/**
 * Сторінка рішення: код, лог компіляції та детальний звіт по кожному тест-кейсу
 * (статус, фактичний час, пам’ять, бали). Доступна автору рішення, викладачеві
 * відповідної лабораторної та адміністратору (п. 4.1.2.3–4.1.2.4 ТЗ).
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CodeEditor from '../components/CodeEditor';
import { PageHeading, PageShell } from '../components/Layout';
import TestReport from '../components/TestReport';
import { Alert, Badge, Button, Card, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatDateTime, formatMemory, formatTime, LANGUAGE_LABEL, submissionVerdict, TEST_STATUS } from '../lib/format';
import type { SubmissionDetail } from '../lib/types';

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <div className="mt-1 text-sm font-bold text-slate-900">{children}</div>
    </div>
  );
}

export default function SubmissionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<SubmissionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  // Завантаження; якщо рішення ще перевіряється — оновлюємо кожні 1,5 с
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const load = async (): Promise<void> => {
      try {
        const detail = await api.get<SubmissionDetail>(`/submissions/${id}`);
        if (cancelled) return;
        setData(detail);
        if (detail.status === 'PENDING' || detail.status === 'RUNNING') timer = window.setTimeout(() => void load(), 1500);
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    };
    void load();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [id]);

  const copyCode = async (): Promise<void> => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Не вдалося скопіювати код у буфер обміну');
    }
  };

  if (error && !data) {
    return (
      <PageShell maxWidth="max-w-3xl">
        <Alert className="mt-8">{error}</Alert>
        <Button variant="secondary" className="mt-4" onClick={() => navigate(-1)}>Назад</Button>
      </PageShell>
    );
  }
  if (!data) {
    return <PageShell><div className="grid place-items-center py-24 text-brand-500"><Spinner className="h-8 w-8" /></div></PageShell>;
  }

  const verdict = submissionVerdict(data);
  const selected = data.results.find((result) => result.id === selectedId) ?? null;
  const isStaff = user?.role !== 'STUDENT';

  return (
    <PageShell maxWidth="max-w-6xl">
      <PageHeading
        title={`Рішення #${data.id}`}
        subtitle={`${data.lab.title}${isStaff ? ` · ${data.user.name} (${data.user.email})` : ''}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>Назад</Button>
            <Link to={`/labs/${data.lab.id}`}><Button variant="secondary" icon="code">Відкрити лабораторну</Button></Link>
          </>
        }
      />
      {error ? <Alert className="mb-4">{error}</Alert> : null}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Meta label="Результат"><Badge tone={verdict.tone}>{verdict.label}</Badge></Meta>
        <Meta label="Бали">{data.score} <span className="font-medium text-slate-400">/ {data.maxScore}</span></Meta>
        <Meta label="Мова">{LANGUAGE_LABEL[data.language]}</Meta>
        <Meta label="Надіслано">{formatDateTime(data.createdAt)}</Meta>
        <Meta label="Ліміти">{data.lab.timeLimitMs} мс · {data.lab.memoryLimitMb} МБ</Meta>
      </div>

      {data.status === 'COMPILATION_ERROR' ? (
        <Card className="mb-6 p-5">
          <h2 className="mb-2 text-base font-extrabold text-rose-700">Помилка компіляції</h2>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-50 p-3 font-mono text-xs text-rose-900">{data.compileLog}</pre>
        </Card>
      ) : null}
      {data.status === 'SYSTEM_ERROR' ? (
        <Alert className="mb-6">Системна помилка під час перевірки: {data.errorLog ?? 'невідома помилка'}. Спробуйте надіслати рішення ще раз.</Alert>
      ) : null}
      {data.status === 'PENDING' || data.status === 'RUNNING' ? (
        <Alert kind="info" className="mb-6"><span className="inline-flex items-center gap-2"><Spinner className="h-4 w-4" /> Рішення перевіряється — сторінка оновиться автоматично.</span></Alert>
      ) : null}

      {data.results.length > 0 ? (
        <Card className="mb-6">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-slate-900">Результати тест-кейсів</h2>
            <p className="text-xs text-slate-500">Оберіть рядок, щоб побачити деталі тесту</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 font-bold">№</th><th className="px-3 py-3 font-bold">Тест</th><th className="px-3 py-3 font-bold">Статус</th>
                  <th className="px-3 py-3 font-bold">Час</th><th className="px-3 py-3 font-bold">Пам’ять</th><th className="px-5 py-3 text-right font-bold">Бали</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.results.map((result, index) => {
                  const meta = TEST_STATUS[result.status];
                  const active = result.id === selectedId;
                  return (
                    <tr key={result.id} onClick={() => setSelectedId(active ? null : result.id)} className={`cursor-pointer transition ${active ? 'bg-brand-50/70' : 'hover:bg-slate-50'}`}>
                      <td className="px-5 py-3 font-bold text-slate-400">
                        <button type="button" aria-expanded={active} className="font-bold text-slate-500 hover:text-brand-600">{index + 1}</button>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-800">{result.title || (result.isPublic ? 'Публічний тест' : 'Приватний тест')}</td>
                      <td className="px-3 py-3"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                      <td className="px-3 py-3 text-slate-600">{formatTime(result.timeMs)}</td>
                      <td className="px-3 py-3 text-slate-600">{formatMemory(result.memoryKb)}</td>
                      <td className="px-5 py-3 text-right font-bold text-slate-800">{result.points}<span className="font-medium text-slate-400"> / {result.maxPoints}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {selected ? <div className="border-t border-slate-100 bg-slate-50/60 p-5"><TestReport result={selected} /></div> : null}
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-base font-extrabold text-slate-900">Вихідний код</h2>
          <Button variant="secondary" size="sm" icon={copied ? 'check' : 'file-text'} onClick={() => void copyCode()}>{copied ? 'Скопійовано' : 'Копіювати'}</Button>
        </div>
        <div className="h-[420px]">
          <CodeEditor value={data.code} language={data.language} readOnly />
        </div>
      </Card>
    </PageShell>
  );
}
