/**
 * Детальний звіт про один тест-кейс: статус, фактичний час, пам’ять, бали та — якщо доступно —
 * вхідні дані, очікуваний і фактичний вивід, а також лог компіляції, помилки та код спроби.
 * Для приватних тестів студент бачить лише метрики та повідомлення про приховані дані.
 */
import { formatMemory, formatTime, TEST_STATUS } from '../lib/format';
import type { SubmissionDetail, SubmissionResult } from '../lib/types';
import { Badge } from './ui';

function Block({
  title,
  text,
  error = false,
  dark,
}: {
  title: string;
  text: string | null;
  error?: boolean;
  dark: boolean;
}) {
  const surface = error
    ? dark
      ? 'bg-rose-500/10 text-rose-200'
      : 'bg-rose-50 text-rose-800'
    : dark
      ? 'bg-ink-950 text-ink-100'
      : 'bg-slate-50 text-slate-800';

  return (
    <div className="min-w-0">
      <p
        className={`mb-1 text-[11px] font-bold uppercase tracking-wider ${
          dark ? 'text-ink-300' : 'text-slate-500'
        }`}
      >
        {title}
      </p>
      <pre
        className={`max-h-52 overflow-auto whitespace-pre rounded-lg p-3 font-mono text-xs leading-relaxed ${surface} ${
          dark ? 'scroll-dark' : ''
        }`}
      >
        {text === null || text === '' ? '∅ (порожньо)' : text}
      </pre>
    </div>
  );
}

export default function TestReport({
  result,
  submission,
  dark = false,
}: {
  result: SubmissionResult;
  submission?: Pick<SubmissionDetail, 'compileLog' | 'errorLog' | 'code' | 'language'> | null;
  dark?: boolean;
}) {
  const meta = TEST_STATUS[result.status];
  const hasDetails =
    result.input !== null || result.expectedOutput !== null || result.actualOutput !== null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={meta.tone} dark={dark}>
          {meta.label}
        </Badge>
        {!result.isPublic ? (
          <Badge tone="muted" dark={dark}>
            Приватний тест
          </Badge>
        ) : null}
        <span
          className={`text-xs font-semibold ${
            dark ? 'text-ink-300' : 'text-slate-500'
          }`}
        >
          {formatTime(result.timeMs)} · {formatMemory(result.memoryKb)} · {result.points}/
          {result.maxPoints} балів
        </span>
      </div>

      {hasDetails ? (
        <div className="grid gap-3 md:grid-cols-3">
          <Block title="Вхідні дані" text={result.input} dark={dark} />
          <Block title="Очікуваний результат" text={result.expectedOutput} dark={dark} />
          <Block title="Фактичний результат" text={result.actualOutput} dark={dark} />
        </div>
      ) : (
        <p className={`text-sm ${dark ? 'text-ink-300' : 'text-slate-500'}`}>
          Вхідні та очікувані дані приватного тесту приховані — це забезпечує об’єктивне
          оцінювання.
        </p>
      )}

      {result.stderr ? (
        <Block title="Повідомлення про помилку (stderr)" text={result.stderr} error dark={dark} />
      ) : null}

      {submission?.compileLog ? (
        <Block title="Лог компіляції (compileLog)" text={submission.compileLog} error dark={dark} />
      ) : null}

      {submission?.errorLog ? (
        <Block title="Системна помилка (errorLog)" text={submission.errorLog} error dark={dark} />
      ) : null}

      {submission?.code ? (
        <Block title="Код надісланої спроби (code)" text={submission.code} dark={dark} />
      ) : null}
    </div>
  );
}