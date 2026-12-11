/** Форматування дат, одиниць виміру та відображення статусів. */
import type { Language, Role, SubmissionStatus, TestStatus } from './types';

export const LANGUAGE_LABEL: Record<Language, string> = {
  JAVASCRIPT: 'JavaScript',
  PYTHON: 'Python',
  CPP: 'C++',
};

/** Розширення файлу за мовою та мова за розширенням (завантаження рішення файлом) */
export const LANGUAGE_FILE: Record<Language, string> = { JAVASCRIPT: 'main.js', PYTHON: 'main.py', CPP: 'main.cpp' };
export const EXTENSION_LANGUAGE: Record<string, Language> = {
  js: 'JAVASCRIPT',
  py: 'PYTHON',
  cpp: 'CPP',
  cc: 'CPP',
  cxx: 'CPP',
};

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Студент',
  TEACHER: 'Викладач',
  ADMIN: 'Адміністратор',
};

/** Семантичний «тон» статусу — визначає колір бейджа */
export type Tone = 'ok' | 'bad' | 'warn' | 'info' | 'muted';

export const TEST_STATUS: Record<TestStatus, { label: string; tone: Tone }> = {
  PASSED: { label: 'Passed', tone: 'ok' },
  WRONG_ANSWER: { label: 'Wrong Answer', tone: 'bad' },
  COMPILATION_ERROR: { label: 'Compilation Error', tone: 'bad' },
  TIME_LIMIT_EXCEEDED: { label: 'Time Limit Exceeded', tone: 'warn' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory Limit Exceeded', tone: 'warn' },
  RUNTIME_ERROR: { label: 'Runtime Error', tone: 'bad' },
};

export const SUBMISSION_STATUS: Record<SubmissionStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'У черзі', tone: 'muted' },
  RUNNING: { label: 'Перевіряється', tone: 'info' },
  COMPLETED: { label: 'Перевірено', tone: 'ok' },
  COMPILATION_ERROR: { label: 'Compilation Error', tone: 'bad' },
  SYSTEM_ERROR: { label: 'Системна помилка', tone: 'warn' },
};

/** Підсумковий вердикт за рішенням: враховує набрані бали. */
export function submissionVerdict(item: { status: SubmissionStatus; score: number; maxScore: number }): {
  label: string;
  tone: Tone;
} {
  if (item.status !== 'COMPLETED') return SUBMISSION_STATUS[item.status];
  if (item.maxScore > 0 && item.score >= item.maxScore) return { label: 'Зараховано', tone: 'ok' };
  if (item.score === 0) return { label: 'Не пройдено', tone: 'bad' };
  return { label: 'Частково', tone: 'warn' };
}

/** Класи бейджа для світлої теми */
export const TONE_LIGHT: Record<Tone, string> = {
  ok: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  bad: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  warn: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  info: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  muted: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

/** Класи бейджа для темного робочого простору */
export const TONE_DARK: Record<Tone, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  bad: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
  warn: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
  info: 'bg-brand-500/20 text-brand-200 ring-brand-400/30',
  muted: 'bg-ink-700 text-ink-200 ring-ink-500/40',
};

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Стан дедлайну: скільки залишилось або що він минув. */
export function deadlineState(iso: string | null): { label: string; tone: Tone; overdue: boolean } {
  if (!iso) return { label: 'Без дедлайну', tone: 'muted', overdue: false };
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs < 0) return { label: 'Дедлайн минув', tone: 'bad', overdue: true };
  const days = Math.floor(diffMs / 86_400_000);
  if (days >= 1) return { label: `Залишилось ${days} дн.`, tone: days <= 3 ? 'warn' : 'info', overdue: false };
  const hours = Math.max(1, Math.floor(diffMs / 3_600_000));
  return { label: `Залишилось ${hours} год.`, tone: 'warn', overdue: false };
}

export function formatMemory(kb: number): string {
  if (kb <= 0) return '—';
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} МБ` : `${kb} КБ`;
}

export function formatTime(ms: number): string {
  return `${ms} мс`;
}

/** Значення для <input type="datetime-local"> із ISO-рядка (локальний час користувача). */
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Перетворює значення datetime-local на ISO (UTC); порожнє значення -> null. */
export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part * 100) / total) : 0;
}
