/* Сторінка виконання лабораторної */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import CodeEditor from '../components/CodeEditor';
import { AppHeader } from '../components/Layout';
import TestReport from '../components/TestReport';
import { Badge, Button, Icon, ProgressBar, Spinner, Tabs } from '../components/ui';
import type { IconName } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import {
  deadlineState,
  EXTENSION_LANGUAGE,
  formatDateTime,
  formatMemory,
  formatTime,
  LANGUAGE_FILE,
  LANGUAGE_LABEL,
  percent,
  submissionVerdict,
  TEST_STATUS,
} from '../lib/format';
import type { Tone } from '../lib/format';
import { STARTER_CODE } from '../lib/templates';
import type {
  LabDetail,
  LabSummary,
  LabTest,
  Language,
  RunResult,
  RunStatus,
  SubmissionDetail,
  SubmissionListItem,
  SubmissionResult,
} from '../lib/types';

type BottomTab = 'input' | 'output' | 'report' | 'history';

const RUN_STATUS: Record<RunStatus, { label: string; tone: Tone }> = {
  OK: { label: 'Виконано успішно', tone: 'ok' },
  COMPILATION_ERROR: { label: 'Compilation Error', tone: 'bad' },
  TIME_LIMIT_EXCEEDED: { label: 'Time Limit Exceeded', tone: 'warn' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory Limit Exceeded', tone: 'warn' },
  RUNTIME_ERROR: { label: 'Runtime Error', tone: 'bad' },
};

/** Прибирає «ЛР №N.» з назви, бо номер уже є в списку. */
function shortTitle(title: string): string {
  return title.replace(/^(Лабораторна|ЛР)\s*(робота\s*)?№?\s*\d+\.?\s*/i, '') || title;
}

/** Підпис, колір і іконка картки тесту залежно від результату. */
function cardAppearance(
  result: SubmissionResult | undefined,
  checking: boolean,
): {
  label: string;
  labelClass: string;
  icon: IconName | null;
  squareClass: string;
  segments: string[];
} {
  if (checking) {
    return {
      label: 'Перевіряється…',
      labelClass: 'text-brand-200',
      icon: null,
      squareClass: 'bg-ink-700 text-brand-200',
      segments: ['bg-brand-400/60', 'bg-ink-600', 'bg-ink-600'],
    };
  }
  if (!result) {
    return {
      label: 'Not run',
      labelClass: 'text-ink-300',
      icon: 'clock',
      squareClass: 'bg-ink-700 text-ink-400',
      segments: ['bg-ink-600', 'bg-ink-600', 'bg-ink-600'],
    };
  }
  if (result.status === 'PASSED') {
    return {
      label: 'Passed',
      labelClass: 'text-emerald-300',
      icon: 'check',
      squareClass: 'bg-emerald-500 text-white',
      segments: ['bg-emerald-400', 'bg-emerald-400', 'bg-emerald-400'],
    };
  }
  if (result.status === 'TIME_LIMIT_EXCEEDED' || result.status === 'MEMORY_LIMIT_EXCEEDED') {
    return {
      label: TEST_STATUS[result.status].label,
      labelClass: 'text-amber-300',
      icon: result.status === 'TIME_LIMIT_EXCEEDED' ? 'clock' : 'cpu',
      squareClass: 'bg-amber-500 text-white',
      segments: ['bg-amber-400', 'bg-ink-600', 'bg-ink-600'],
    };
  }
  return {
    label: TEST_STATUS[result.status].label,
    labelClass: 'text-rose-300',
    icon: 'x',
    squareClass: 'bg-rose-500 text-white',
    segments: ['bg-rose-400', 'bg-ink-600', 'bg-ink-600'],
  };
}

/** Картка тесту в правій панелі. */
function TestCard({
  index,
  test,
  result,
  checking,
  selected,
  onSelect,
}: {
  index: number;
  test: LabTest;
  result?: SubmissionResult;
  checking: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const look = cardAppearance(result, checking);
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!result}
      aria-pressed={selected}
      className={`w-full rounded-xl p-3.5 text-left ring-1 transition ${
        selected ? 'bg-ink-700 ring-brand-400/70' : 'bg-ink-800 ring-ink-700 hover:ring-ink-500'
      } disabled:cursor-default`}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-300">
        <span className="truncate">
          Test Case {index + 1}: {test.title || 'Приватний тест'}
        </span>
        <Icon name="chevron-right" className="h-3.5 w-3.5 text-ink-400" />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <span className={`text-[15px] font-bold leading-tight ${look.labelClass}`}>{look.label}</span>
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${look.squareClass}`}
        >
          {checking ? (
            <Spinner className="h-4 w-4" />
          ) : look.icon ? (
            <Icon name={look.icon} className="h-4 w-4" />
          ) : null}
        </span>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {look.segments.map((segment, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${segment}`} />
        ))}
      </div>
      {result ? (
        <p className="mt-2 text-[11px] font-medium text-ink-400">
          {formatTime(result.timeMs)} · {formatMemory(result.memoryKb)} · {result.points}/
          {result.maxPoints} б.
        </p>
      ) : (
        <p className="mt-2 text-[11px] font-medium text-ink-400">
          {test.isPublic ? 'Публічний' : 'Приватний'} · {test.points} б.
        </p>
      )}
    </button>
  );
}

export default function WorkspacePage() {
  const { labId } = useParams();
  const id = Number(labId);
  const { user } = useAuth();

  // дані
  const [labs, setLabs] = useState<LabSummary[]>([]);
  const [lab, setLab] = useState<LabDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionListItem[]>([]);
  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);

  // редактор
  const [language, setLanguage] = useState<Language>('PYTHON');
  const [code, setCode] = useState('');
  const [dirty, setDirty] = useState(false);
  /** false, поки вантажиться чернетка для поточної лабораторної та мови */
  const [draftReady, setDraftReady] = useState(false);
  const [saving, setSaving] = useState(false);

  // запуск
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [submitBusy, setSubmitBusy] = useState(false);

  // інтерфейс
  const [bottomTab, setBottomTab] = useState<BottomTab>('input');
  const [selectedResultId, setSelectedResultId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);
  /** код із файлу чи історії, який треба підставити після зміни мови */
  const externalCode = useRef<string | null>(null);
  /** лабораторна й мова, до яких належить код у редакторі (для автозбереження) */
  const loadedKey = useRef<{ labId: number; language: Language } | null>(null);
  /** поточний код, щоб зберегти його при виході зі сторінки */
  const latest = useRef({ code, dirty });
  latest.current = { code, dirty };

  const showToast = useCallback((kind: 'ok' | 'error', text: string) => setToast({ kind, text }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshHistory = useCallback(async () => {
    if (!user || !Number.isInteger(id)) return;
    try {
      setHistory(await api.get<SubmissionListItem[]>(`/submissions?labId=${id}&userId=${user.id}`));
    } catch {
      /* історія другорядна — помилку не показуємо */
    }
  }, [id, user]);

  // завантаження списку лабораторних (сайдбар)
  useEffect(() => {
    api.get<LabSummary[]>('/labs').then(setLabs).catch(() => undefined);
  }, []);

  // завантаження лабораторної та історії
  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setLoadError('Некоректний ідентифікатор лабораторної');
      return;
    }
    let cancelled = false;
    setLab(null);
    setLoadError(null);
    setSubmission(null);
    setPendingId(null);
    setRunResult(null);
    setRunError(null);
    setSelectedResultId(null);
    setBottomTab('input');

    (async () => {
      try {
        const detail = await api.get<LabDetail>(`/labs/${id}`);
        if (cancelled) return;
        setLab(detail);
        setLanguage((current) =>
          detail.languages.includes(current) ? current : detail.languages[0] ?? 'PYTHON',
        );
        if (!user) return;
        const items = await api.get<SubmissionListItem[]>(
          `/submissions?labId=${id}&userId=${user.id}`,
        );
        if (cancelled) return;
        setHistory(items);
        if (items[0]) {
          const last = await api.get<SubmissionDetail>(`/submissions/${items[0].id}`);
          if (cancelled) return;
          setSubmission(last);
          const target =
            last.results.find((item) => item.status !== 'PASSED') ?? last.results[0] ?? null;
          setSelectedResultId(target ? target.id : null);
          if (last.status === 'PENDING' || last.status === 'RUNNING') setPendingId(last.id);
        }
      } catch (e) {
        if (!cancelled) setLoadError(errorMessage(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  // чернетка для (лабораторна, мова)
  useEffect(() => {
    if (!lab) return;
    let cancelled = false;
    const key = { labId: lab.id, language };
    setDraftReady(false);
    api
      .get<{ code: string | null }>(`/labs/${lab.id}/draft?language=${language}`)
      .catch(() => ({ code: null }))
      .then((response) => {
        if (cancelled) return;
        loadedKey.current = key;
        setDraftReady(true);
        const external = externalCode.current;
        externalCode.current = null;
        if (external !== null) {
          setCode(external);
          setDirty(true);
        } else {
          setCode(response.code ?? STARTER_CODE[language]);
          setDirty(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lab?.id, language]);

  // зберігаємо чернетку при виході зі сторінки або переході на іншу лабораторну
  useEffect(() => {
    return () => {
      const key = loadedKey.current;
      const snapshot = latest.current;
      if (key && snapshot.dirty) {
        void api
          .put(`/labs/${key.labId}/draft`, { language: key.language, code: snapshot.code })
          .catch(() => undefined);
      }
    };
  }, [lab?.id]);

  // опитування статусу перевірки
  useEffect(() => {
    if (pendingId === null) return;
    let cancelled = false;
    let timer: number | undefined;

    const tick = async (): Promise<void> => {
      try {
        const detail = await api.get<SubmissionDetail>(`/submissions/${pendingId}`);
        if (cancelled) return;
        setSubmission(detail);
        if (detail.status === 'PENDING' || detail.status === 'RUNNING') {
          timer = window.setTimeout(() => void tick(), 1000);
          return;
        }
        setPendingId(null);
        void refreshHistory();
        const target =
          detail.results.find((result) => result.status !== 'PASSED') ??
          detail.results[0] ??
          null;
        setSelectedResultId(target ? target.id : null);
        setBottomTab('report');
      } catch (e) {
        if (cancelled) return;
        setPendingId(null);
        showToast('error', errorMessage(e));
      }
    };
    timer = window.setTimeout(() => void tick(), 500);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [pendingId, refreshHistory, showToast]);

  // дії
  const saveDraft = useCallback(async () => {
    if (!lab || !draftReady) return;
    setSaving(true);
    try {
      await api.put(`/labs/${lab.id}/draft`, { language, code });
      setDirty(false);
      showToast('ok', 'Чернетку збережено');
    } catch (e) {
      showToast('error', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }, [lab, draftReady, language, code, showToast]);

  // Ctrl/Cmd + S — зберегти чернетку
  const saveRef = useRef(saveDraft);
  saveRef.current = saveDraft;
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Підставляє код у редактор; якщо мова інша — спершу зберігає чернетку й перемикає мову. */
  const applyExternalCode = async (text: string, nextLanguage: Language): Promise<void> => {
    if (nextLanguage === language) {
      setCode(text);
      setDirty(true);
      return;
    }
    if (lab && dirty && draftReady) {
      await api.put(`/labs/${lab.id}/draft`, { language, code }).catch(() => undefined);
    }
    externalCode.current = text;
    setLanguage(nextLanguage);
  };

  const changeLanguage = async (next: Language): Promise<void> => {
    if (next === language) return;
    if (lab && dirty && draftReady) {
      await api.put(`/labs/${lab.id}/draft`, { language, code }).catch(() => undefined);
    }
    setLanguage(next);
  };

  /** Читає рішення з файлу (.js, .py, .cpp). */
  const onFileSelected = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !lab) return;
    const detected = EXTENSION_LANGUAGE[file.name.split('.').pop()?.toLowerCase() ?? ''];
    if (!detected) return showToast('error', 'Підтримуються лише файли .js, .py та .cpp');
    if (file.size > 100_000) return showToast('error', 'Файл завеликий (максимум 100 КБ)');
    if (!lab.languages.includes(detected)) {
      return showToast(
        'error',
        `Мова ${LANGUAGE_LABEL[detected]} не дозволена для цієї лабораторної`,
      );
    }
    await applyExternalCode(await file.text(), detected);
    showToast('ok', `Завантажено файл ${file.name}`);
  };

  /** Пробний запуск на своїх даних, без оцінювання. */
  const runCode = async (): Promise<void> => {
    if (!lab || !draftReady) return;
    setRunning(true);
    setRunError(null);
    setRunResult(null);
    setBottomTab('output');
    try {
      setRunResult(
        await api.post<RunResult>(`/labs/${lab.id}/run`, { language, code, input: stdin }),
      );
    } catch (e) {
      setRunError(errorMessage(e));
    } finally {
      setRunning(false);
    }
  };

  /** Відправка на перевірку за всіма тестами. */
  const submitCode = async (): Promise<void> => {
    if (!lab || !draftReady) return;
    setSubmitBusy(true);
    try {
      const response = await api.post<{ id: number }>(`/labs/${lab.id}/submissions`, {
        language,
        code,
      });
      setDirty(false);
      setSelectedResultId(null);
      setPendingId(response.id);
      setBottomTab('report');
      showToast('ok', 'Рішення надіслано на перевірку');
    } catch (e) {
      showToast('error', errorMessage(e));
    } finally {
      setSubmitBusy(false);
    }
  };

  /** Показує звіт старої спроби. */
  const showSubmission = async (submissionId: number): Promise<void> => {
    try {
      const detail = await api.get<SubmissionDetail>(`/submissions/${submissionId}`);
      const target =
        detail.results.find((result) => result.status !== 'PASSED') ?? detail.results[0] ?? null;
      setSubmission(detail);
      setSelectedResultId(target ? target.id : null);
      setBottomTab('report');
    } catch (e) {
      showToast('error', errorMessage(e));
    }
  };

  /** Повертає в редактор код зі старої спроби. */
  const restoreSubmission = async (submissionId: number): Promise<void> => {
    try {
      const detail = await api.get<SubmissionDetail>(`/submissions/${submissionId}`);
      await applyExternalCode(detail.code, detail.language);
      showToast('ok', `Відновлено код спроби №${detail.id}`);
    } catch (e) {
      showToast('error', errorMessage(e));
    }
  };

  // стани завантаження
  if (loadError) {
    return (
      <div className="min-h-screen bg-ink-950 text-ink-100">
        <AppHeader dark />
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <p className="text-lg font-bold">Не вдалося відкрити лабораторну</p>
          <p className="mt-2 text-sm text-ink-300">{loadError}</p>
          <Link to="/" className="mt-6 inline-block">
            <Button variant="dark">До списку робіт</Button>
          </Link>
        </div>
      </div>
    );
  }
  if (!lab) {
    return (
      <div className="min-h-screen bg-ink-950 text-ink-300">
        <AppHeader dark />
        <div className="grid place-items-center py-32">
          <Spinner className="h-8 w-8" />
        </div>
      </div>
    );
  }

  // похідні значення
  const isStudent = user?.role === 'STUDENT';
  const deadline = deadlineState(lab.deadline);
  const submitBlocked = isStudent && deadline.overdue;
  const submitting = submitBusy || pendingId !== null;
  const activeSubmission = submission && submission.lab.id === lab.id ? submission : null;
  const results = activeSubmission?.results ?? [];
  const resultByTest = new Map(results.map((result) => [result.testCaseId, result] as const));
  const passedCount = results.filter((result) => result.status === 'PASSED').length;
  const selectedResult = results.find((result) => result.id === selectedResultId) ?? null;
  const verdict = activeSubmission ? submissionVerdict(activeSubmission) : null;
  const checkingNow =
    pendingId !== null &&
    activeSubmission?.id === pendingId &&
    (activeSubmission.status === 'PENDING' || activeSubmission.status === 'RUNNING');
  const examples = lab.tests.filter(
    (test) => test.input !== null && test.expectedOutput !== null,
  );
  const hasSolved = (item: LabSummary): boolean =>
    item.totalPoints > 0 && (item.bestScore ?? 0) >= item.totalPoints;

  return (
    <div className="flex min-h-screen flex-col bg-ink-950 text-ink-100">
      <AppHeader dark />

      <div className="flex flex-1 flex-col lg:grid lg:h-[calc(100vh-3.5rem)] lg:flex-none lg:grid-cols-[18.5rem_minmax(0,1fr)_21rem]">
        {/* ліворуч: завдання та умова */}
        <aside className="scroll-dark max-h-[55vh] overflow-y-auto border-b border-ink-700 bg-ink-900 lg:max-h-none lg:border-b-0 lg:border-r">
          <div className="p-4 pb-3">
            <h2 className="text-xl font-extrabold tracking-tight text-white">
              Лабораторні роботи
            </h2>
          </div>
          <nav className="space-y-0.5 px-2 pb-3" aria-label="Список лабораторних">
            {labs.map((item, index) => (
              <Link
                key={item.id}
                to={`/labs/${item.id}`}
                aria-current={item.id === lab.id ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                  item.id === lab.id
                    ? 'bg-ink-700 font-semibold text-white'
                    : 'text-ink-200 hover:bg-ink-800'
                }`}
              >
                <span className="font-mono text-xs text-ink-400">
                  {String(index + 1).padStart(2, '0')}:
                </span>
                <span className="min-w-0 flex-1 truncate">{shortTitle(item.title)}</span>
                {isStudent && hasSolved(item) ? (
                  <Icon name="check" className="h-4 w-4 text-emerald-400" />
                ) : null}
              </Link>
            ))}
          </nav>

          <section className="border-t border-ink-700 p-4">
            <h1 className="text-[17px] font-extrabold leading-snug text-white">{lab.title}</h1>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="muted" dark>
                <Icon name="clock" className="h-3 w-3" />
                {lab.timeLimitMs} мс
              </Badge>
              <Badge tone="muted" dark>
                <Icon name="cpu" className="h-3 w-3" />
                {lab.memoryLimitMb} МБ
              </Badge>
              <Badge tone={deadline.tone} dark>
                {deadline.label}
              </Badge>
            </div>
            {lab.deadline ? (
              <p className="mt-2 text-xs text-ink-400">
                Дедлайн: {formatDateTime(lab.deadline)}
              </p>
            ) : null}
            <p className="mt-4 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-200">
              {lab.description}
            </p>

            {examples.length > 0 ? (
              <div className="mt-5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-300">
                  Приклади
                </p>
                {examples.map((test, index) => (
                  <div
                    key={test.id}
                    className="rounded-lg bg-ink-800 p-3 ring-1 ring-ink-700"
                  >
                    <p className="mb-1.5 text-xs font-semibold text-ink-300">
                      Приклад {index + 1}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase text-ink-400">Вхід</p>
                        <pre className="whitespace-pre-wrap break-words font-mono text-xs text-ink-100">
                          {test.input}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase text-ink-400">Вихід</p>
                        <pre className="whitespace-pre-wrap break-words font-mono text-xs text-ink-100">
                          {test.expectedOutput}
                        </pre>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </aside>

        {/* центр: редактор і нижня панель */}
        <main className="flex min-h-[75vh] min-w-0 flex-col lg:min-h-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2.5">
            <label className="sr-only" htmlFor="language">
              Мова програмування
            </label>
            <select
              id="language"
              value={language}
              onChange={(e) => void changeLanguage(e.target.value as Language)}
              className="rounded-lg border border-ink-600 bg-ink-800 px-3 py-1.5 text-sm font-semibold text-ink-100"
            >
              {lab.languages.map((item) => (
                <option key={item} value={item}>
                  {LANGUAGE_LABEL[item]}
                </option>
              ))}
            </select>
            <span className="font-mono text-xs text-ink-400">
              {LANGUAGE_FILE[language]}
              {dirty ? ' ●' : ''}
            </span>
            {!isStudent ? (
              <Link
                to={`/labs/${lab.id}/edit`}
                className="text-xs font-semibold text-brand-300 hover:underline"
              >
                Редагувати лабораторну
              </Link>
            ) : null}

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <input
                ref={fileInput}
                type="file"
                accept=".js,.py,.cpp,.cc,.cxx"
                className="hidden"
                onChange={(e) => void onFileSelected(e)}
                aria-label="Завантажити файл рішення"
              />
              <Button
                variant="dark"
                size="sm"
                icon="upload"
                disabled={!draftReady}
                onClick={() => fileInput.current?.click()}
              >
                Файл
              </Button>
              <Button
                variant="dark"
                size="sm"
                icon="save"
                loading={saving}
                disabled={!draftReady}
                onClick={() => void saveDraft()}
                title="Зберегти чернетку (Ctrl/Cmd + S)"
              >
                Зберегти
              </Button>
              <Button
                variant="dark"
                size="sm"
                icon="play"
                loading={running}
                disabled={!draftReady}
                onClick={() => void runCode()}
              >
                Запустити
              </Button>
              <Button
                size="sm"
                icon="send"
                loading={submitting}
                disabled={submitBlocked || !draftReady}
                onClick={() => void submitCode()}
                title={submitBlocked ? 'Дедлайн минув' : 'Надіслати на повну перевірку'}
              >
                Надіслати на перевірку
              </Button>
            </div>
          </div>

          <div className="relative min-h-[340px] flex-1">
            <div className="absolute inset-0">
              <CodeEditor
                value={code}
                language={language}
                readOnly={!draftReady}
                onChange={(value) => {
                  setCode(value);
                  setDirty(true);
                }}
              />
            </div>
          </div>

          {/* Нижня панель */}
          <section
            className="flex h-72 shrink-0 flex-col border-t border-ink-700 bg-ink-900"
            aria-label="Панель виводу"
          >
            <div className="flex items-center justify-between gap-3 border-b border-ink-700 px-3 py-2">
              <Tabs
                dark
                value={bottomTab}
                onChange={setBottomTab}
                options={[
                  { value: 'input', label: 'Вхідні дані' },
                  { value: 'output', label: 'Вивід / помилки' },
                  { value: 'report', label: 'Звіт тесту' },
                  { value: 'history', label: 'Історія', count: history.length },
                ]}
              />
              {submitBlocked ? (
                <span className="text-xs font-semibold text-rose-300">
                  Дедлайн минув — надсилання закрито
                </span>
              ) : null}
            </div>

            <div className="scroll-dark min-h-0 flex-1 overflow-y-auto p-3">
              {bottomTab === 'input' ? (
                <div className="flex h-full flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-300">
                    <span>Передаються програмі в stdin при запуску.</span>
                    {examples.map((test, index) => (
                      <button
                        key={test.id}
                        type="button"
                        onClick={() => setStdin(test.input ?? '')}
                        className="rounded-md bg-ink-700 px-2 py-1 font-semibold text-ink-100 hover:bg-ink-600"
                      >
                        Вставити приклад {index + 1}
                      </button>
                    ))}
                  </div>
                  <textarea
                    aria-label="Власні вхідні дані"
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    spellCheck={false}
                    placeholder="Вхідні дані для запуску…"
                    className="min-h-0 flex-1 resize-none rounded-lg border border-ink-600 bg-ink-950 p-3 font-mono text-xs text-ink-100 placeholder:text-ink-500 focus:border-brand-400 focus:outline-none"
                  />
                </div>
              ) : null}

              {bottomTab === 'output' ? (
                running ? (
                  <p className="flex items-center gap-2 text-sm text-ink-300">
                    <Spinner className="h-4 w-4" /> Виконується…
                  </p>
                ) : runError ? (
                  <pre className="whitespace-pre-wrap rounded-lg bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                    {runError}
                  </pre>
                ) : runResult ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={RUN_STATUS[runResult.status].tone} dark>
                        {RUN_STATUS[runResult.status].label}
                      </Badge>
                      <span className="text-xs font-semibold text-ink-300">
                        {formatTime(runResult.timeMs)} · {formatMemory(runResult.memoryKb)}
                      </span>
                    </div>
                    {runResult.stdout !== '' ? (
  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-950 p-3 font-mono text-xs text-ink-100">
    {runResult.stdout}
  </pre>
) : !runResult.stderr ? (
  <p className="text-xs text-ink-400">stdout порожній</p>
) : null}
                    {runResult.stderr ? (
                      <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                        {runResult.stderr}
                      </pre>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-ink-300">
                    Тут буде результат запуску. Вхідні дані беруться з вкладки «Вхідні дані».
                  </p>
                )
              ) : null}

              {bottomTab === 'report' ? (
                checkingNow ? (
                  <p className="flex items-center gap-2 text-sm text-ink-300">
                    <Spinner className="h-4 w-4" /> Йде перевірка…
                  </p>
                ) : activeSubmission?.status === 'COMPILATION_ERROR' ? (
                  <div className="space-y-2">
                    <Badge tone="bad" dark>
                      Compilation Error
                    </Badge>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                      {activeSubmission.compileLog}
                    </pre>
                  </div>
                ) : activeSubmission?.status === 'SYSTEM_ERROR' ? (
                  <div className="space-y-2">
                    <Badge tone="warn" dark>
                      Системна помилка
                    </Badge>
                    <p className="text-sm text-ink-200">
                      {activeSubmission.errorLog ??
                        'Не вдалося виконати перевірку. Спробуйте пізніше.'}
                    </p>
                  </div>
                ) : selectedResult ? (
                  <TestReport result={selectedResult} submission={activeSubmission} dark />
                ) : activeSubmission ? (
                  <p className="text-sm text-ink-300">
                    Оберіть тест у правій панелі, щоб побачити деталі.
                  </p>
                ) : (
                  <p className="text-sm text-ink-300">
                    Після відправки тут буде звіт по тестах.
                  </p>
                )
              ) : null}

              {bottomTab === 'history' ? (
                history.length === 0 ? (
                  <p className="text-sm text-ink-300">
                    Ви ще не надсилали рішень для цієї лабораторної.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wider text-ink-400">
                        <th className="py-1.5 pr-3 font-bold">№</th>
                        <th className="pr-3 font-bold">Дата</th>
                        <th className="pr-3 font-bold">Мова</th>
                        <th className="pr-3 font-bold">Результат</th>
                        <th className="pr-3 font-bold">Бали</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-700">
                      {history.map((item) => {
                        const v = submissionVerdict(item);
                        return (
                          <tr
                            key={item.id}
                            className={activeSubmission?.id === item.id ? 'bg-ink-800' : ''}
                          >
                            <td className="py-2 pr-3 font-mono text-ink-300">#{item.id}</td>
                            <td className="pr-3 text-ink-200">{formatDateTime(item.createdAt)}</td>
                            <td className="pr-3 text-ink-200">{LANGUAGE_LABEL[item.language]}</td>
                            <td className="pr-3">
                              <Badge tone={v.tone} dark>
                                {v.label}
                              </Badge>
                            </td>
                            <td className="pr-3 font-semibold text-ink-100">
                              {item.score}/{item.maxScore}
                            </td>
                            <td className="space-x-3 whitespace-nowrap text-right">
                              <button
                                type="button"
                                onClick={() => void showSubmission(item.id)}
                                className="font-bold text-brand-300 hover:underline"
                              >
                                Звіт
                              </button>
                              <button
                                type="button"
                                onClick={() => void restoreSubmission(item.id)}
                                className="font-bold text-brand-300 hover:underline"
                              >
                                Відновити код
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              ) : null}
            </div>
          </section>
        </main>

        {/* праворуч: Test Case Status */}
        <aside
          className="scroll-dark overflow-y-auto border-t border-ink-700 bg-ink-900 p-4 lg:border-l lg:border-t-0"
          aria-label="Статус тест-кейсів"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-extrabold tracking-tight text-white">
              Test Case Status
            </h2>
            <span className="text-xs font-semibold text-ink-400">
              {activeSubmission
                ? `${passedCount}/${lab.tests.length}`
                : `${lab.tests.length} тестів`}
            </span>
          </div>

          <div className="mb-4 rounded-xl bg-ink-800 p-3.5 ring-1 ring-ink-700">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-300">
                  Результат
                </p>
                <p className="mt-0.5 text-2xl font-extrabold leading-none text-white">
                  {activeSubmission ? activeSubmission.score : '—'}
                  <span className="text-base font-semibold text-ink-300">
                    {' '}
                    / {activeSubmission ? activeSubmission.maxScore : lab.totalPoints}
                  </span>
                </p>
              </div>
              {checkingNow ? (
                <Badge tone="info" dark>
                  Перевіряється…
                </Badge>
              ) : verdict ? (
                <Badge tone={verdict.tone} dark>
                  {verdict.label}
                </Badge>
              ) : (
                <Badge tone="muted" dark>
                  Не надсилано
                </Badge>
              )}
            </div>
            <ProgressBar
              dark
              value={activeSubmission ? percent(activeSubmission.score, activeSubmission.maxScore) : 0}
              className="mt-3"
            />
            {activeSubmission ? (
              <p className="mt-2 text-[11px] text-ink-400">
                Спроба #{activeSubmission.id} · {formatDateTime(activeSubmission.createdAt)}
              </p>
            ) : null}
          </div>

          <div className="space-y-2.5">
            {lab.tests.map((test, index) => {
              const result = resultByTest.get(test.id);
              return (
                <TestCard
                  key={test.id}
                  index={index}
                  test={test}
                  result={result}
                  checking={checkingNow}
                  selected={!!result && result.id === selectedResultId}
                  onSelect={() => {
                    if (!result) return;
                    setSelectedResultId(result.id);
                    setBottomTab('report');
                  }}
                />
              );
            })}
            {lab.tests.length === 0 ? (
              <p className="text-sm text-ink-300">
                Для цієї лабораторної ще не створено тест-кейсів.
              </p>
            ) : null}
          </div>
        </aside>
      </div>

      {toast ? (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-panel ${
            toast.kind === 'ok' ? 'bg-emerald-500 text-white' : 'bg-rose-600 text-white'
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}