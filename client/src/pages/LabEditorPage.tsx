/**
 * Створення та редагування лабораторної роботи (п. 4.1.2.4 ТЗ):
 *   — умова, дедлайн, мови, Time Limit і Memory Limit;
 *   — набір тест-кейсів «вхідні дані → очікуваний результат» з поділом на публічні та приватні.
 * Усі поля перевіряються Zod-схемами на клієнті та повторно — на сервері.
 */
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageHeading, PageShell } from '../components/Layout';
import { Alert, Badge, Button, Card, EmptyState, Field, Icon, inputClass, Modal, Spinner } from '../components/ui';
import { api, ApiError, errorMessage } from '../lib/api';
import { fromLocalInput, LANGUAGE_LABEL, toLocalInput } from '../lib/format';
import type { LabDetail, LabTest, Language } from '../lib/types';
import { fieldErrors, labFormSchema, serverFieldErrors, testCaseFormSchema } from '../lib/validation';

const ALL_LANGUAGES: Language[] = ['JAVASCRIPT', 'PYTHON', 'CPP'];

interface LabForm {
  title: string;
  description: string;
  deadline: string;
  timeLimitMs: string;
  memoryLimitMb: string;
  languages: Language[];
  published: boolean;
}

const EMPTY_FORM: LabForm = {
  title: '',
  description: '',
  deadline: '',
  timeLimitMs: '2000',
  memoryLimitMb: '128',
  languages: [...ALL_LANGUAGES],
  published: true,
};

type ModalState = { mode: 'create' } | { mode: 'edit'; test: LabTest } | null;

export default function LabEditorPage() {
  const { labId } = useParams();
  const navigate = useNavigate();
  const editingId = labId ? Number(labId) : null;

  const [form, setForm] = useState<LabForm>(EMPTY_FORM);
  const [tests, setTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(editingId !== null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [modal, setModal] = useState<ModalState>(null);

  // При переході між «новою» та існуючою лабораторною починаємо з чистого стану
  useEffect(() => {
    setForm(EMPTY_FORM);
    setTests([]);
    setErrors({});
    setMessage(null);
    setLoading(editingId !== null);
  }, [editingId]);

  const load = useCallback(async () => {
    if (editingId === null) return;
    try {
      const lab = await api.get<LabDetail>(`/labs/${editingId}`);
      setForm({
        title: lab.title,
        description: lab.description,
        deadline: toLocalInput(lab.deadline),
        timeLimitMs: String(lab.timeLimitMs),
        memoryLimitMb: String(lab.memoryLimitMb),
        languages: lab.languages,
        published: lab.published,
      });
      setTests(lab.tests);
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, [editingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const setField = <K extends keyof LabForm>(name: K, value: LabForm[K]): void => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  const toggleLanguage = (language: Language): void => {
    setField('languages', form.languages.includes(language) ? form.languages.filter((item) => item !== language) : [...form.languages, language]);
  };

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setMessage(null);
    const parsed = labFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    const payload = { ...parsed.data, deadline: fromLocalInput(parsed.data.deadline) };
    try {
      if (editingId === null) {
        const created = await api.post<{ id: number }>('/labs', payload);
        navigate(`/labs/${created.id}/edit`, { replace: true });
      } else {
        await api.put(`/labs/${editingId}`, payload);
        setMessage({ kind: 'success', text: 'Зміни збережено' });
      }
    } catch (e) {
      if (e instanceof ApiError) setErrors(serverFieldErrors(e.details));
      setMessage({ kind: 'error', text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const removeLab = async (): Promise<void> => {
    if (editingId === null) return;
    if (!window.confirm('Видалити лабораторну разом із тест-кейсами та всіма рішеннями студентів? Дію не можна скасувати.')) return;
    try {
      await api.delete(`/labs/${editingId}`);
      navigate('/', { replace: true });
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    }
  };

  const removeTest = async (test: LabTest): Promise<void> => {
    if (!window.confirm(`Видалити тест-кейс «${test.title || `№${test.id}`}»?`)) return;
    try {
      await api.delete(`/labs/${editingId}/tests/${test.id}`);
      await load();
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    }
  };

  if (loading) {
    return <PageShell><div className="grid place-items-center py-24 text-brand-500"><Spinner className="h-8 w-8" /></div></PageShell>;
  }

  const totalPoints = tests.reduce((sum, test) => sum + test.points, 0);

  return (
    <PageShell maxWidth="max-w-5xl">
      <PageHeading
        title={editingId === null ? 'Нова лабораторна робота' : 'Редагування лабораторної'}
        subtitle={editingId === null ? 'Заповніть умову та ліміти, після збереження можна додавати тест-кейси' : 'Умова, ресурсні обмеження та набір тест-кейсів'}
        actions={
          editingId !== null ? (
            <>
              <Link to={`/labs/${editingId}`}><Button variant="secondary" icon="eye">Відкрити як студент</Button></Link>
              <Link to={`/results?lab=${editingId}`}><Button variant="secondary" icon="bar-chart">Результати</Button></Link>
            </>
          ) : undefined
        }
      />

      {message ? <Alert kind={message.kind} className="mb-4">{message.text}</Alert> : null}

      <form onSubmit={(event) => void save(event)} noValidate>
        <Card className="space-y-5 p-5 sm:p-6">
          <Field label="Назва" htmlFor="title" error={errors.title}>
            <input id="title" className={inputClass(!!errors.title)} value={form.title} onChange={(e) => setField('title', e.target.value)} placeholder="Лабораторна №4. Рядки та файли" />
          </Field>
          <Field label="Умова завдання" htmlFor="description" error={errors.description} hint="Опишіть формат вхідних і вихідних даних та додайте приклад.">
            <textarea id="description" rows={9} className={`${inputClass(!!errors.description)} leading-relaxed`} value={form.description} onChange={(e) => setField('description', e.target.value)} />
          </Field>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Дедлайн" htmlFor="deadline" error={errors.deadline} hint="Порожньо — без дедлайну">
              <input id="deadline" type="datetime-local" className={inputClass(!!errors.deadline)} value={form.deadline} onChange={(e) => setField('deadline', e.target.value)} />
            </Field>
            <Field label="Time Limit, мс" htmlFor="tl" error={errors.timeLimitMs} hint="На один тест-кейс: 100–10 000">
              <input id="tl" inputMode="numeric" className={inputClass(!!errors.timeLimitMs)} value={form.timeLimitMs} onChange={(e) => setField('timeLimitMs', e.target.value)} />
            </Field>
            <Field label="Memory Limit, МБ" htmlFor="ml" error={errors.memoryLimitMb} hint="На один тест-кейс: 16–1024">
              <input id="ml" inputMode="numeric" className={inputClass(!!errors.memoryLimitMb)} value={form.memoryLimitMb} onChange={(e) => setField('memoryLimitMb', e.target.value)} />
            </Field>
          </div>

          <Field label="Дозволені мови програмування" error={errors.languages}>
            <div className="flex flex-wrap gap-2">
              {ALL_LANGUAGES.map((language) => {
                const active = form.languages.includes(language);
                return (
                  <button key={language} type="button" role="checkbox" aria-checked={active} onClick={() => toggleLanguage(language)} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition ${active ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                    {active ? <Icon name="check" /> : null}
                    {LANGUAGE_LABEL[language]}
                  </button>
                );
              })}
            </div>
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4">
            <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600" checked={form.published} onChange={(e) => setField('published', e.target.checked)} />
            <span>
              <span className="block text-sm font-bold text-slate-800">Опублікувати для студентів</span>
              <span className="block text-xs text-slate-500">Чернетки (неопубліковані роботи) бачите лише ви та адміністратор.</span>
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            {editingId !== null ? <Button variant="ghost" icon="trash" className="!text-rose-600 hover:!bg-rose-50" onClick={() => void removeLab()}>Видалити лабораторну</Button> : <span />}
            <Button type="submit" icon="save" loading={saving}>{editingId === null ? 'Створити лабораторну' : 'Зберегти зміни'}</Button>
          </div>
        </Card>
      </form>

      {/* ---------------------------------------------- Тест-кейси */}
      {editingId !== null ? (
        <section className="mt-8" aria-labelledby="tests-title">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="tests-title" className="text-xl font-extrabold tracking-tight text-slate-900">Тест-кейси</h2>
              <p className="text-sm text-slate-500">{tests.length} шт. · разом {totalPoints} балів · публічні бачать студенти, приватні використовуються лише для оцінювання</p>
            </div>
            <Button icon="plus" onClick={() => setModal({ mode: 'create' })}>Додати тест-кейс</Button>
          </div>

          <Card>
            {tests.length === 0 ? (
              <EmptyState title="Тест-кейсів ще немає" text="Додайте хоча б один тест — без них надсилання рішень неможливе." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {tests.map((test, index) => (
                  <li key={test.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                    <span className="w-7 text-sm font-bold text-slate-400">{index + 1}</span>
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="truncate font-bold text-slate-900">{test.title || 'Без назви'}</p>
                      <p className="truncate font-mono text-xs text-slate-500">{(test.input ?? '').split('\n')[0] || '∅'} → {(test.expectedOutput ?? '').split('\n')[0] || '∅'}</p>
                    </div>
                    {test.isPublic ? <Badge tone="info">Публічний</Badge> : <Badge tone="muted">Приватний</Badge>}
                    <span className="w-16 text-right text-sm font-bold text-slate-700">{test.points} б.</span>
                    <div className="flex">
                      <button type="button" onClick={() => setModal({ mode: 'edit', test })} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600" aria-label="Редагувати тест-кейс" title="Редагувати"><Icon name="edit" /></button>
                      <button type="button" onClick={() => void removeTest(test)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600" aria-label="Видалити тест-кейс" title="Видалити"><Icon name="trash" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      ) : null}

      {modal && editingId !== null ? (
        <TestCaseModal
          labId={editingId}
          test={modal.mode === 'edit' ? modal.test : null}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            await load();
          }}
        />
      ) : null}
    </PageShell>
  );
}

// =============================================================================
// Модальне вікно тест-кейса
// =============================================================================
function TestCaseModal({ labId, test, onClose, onSaved }: { labId: number; test: LabTest | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [values, setValues] = useState({
    title: test?.title ?? '',
    input: test?.input ?? '',
    expectedOutput: test?.expectedOutput ?? '',
    isPublic: test?.isPublic ?? false,
    points: String(test?.points ?? 10),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setValue = <K extends keyof typeof values>(name: K, value: (typeof values)[K]): void => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setServerError(null);
    const parsed = testCaseFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setSaving(true);
    try {
      if (test) await api.put(`/labs/${labId}/tests/${test.id}`, parsed.data);
      else await api.post(`/labs/${labId}/tests`, parsed.data);
      await onSaved();
    } catch (e) {
      if (e instanceof ApiError) setErrors(serverFieldErrors(e.details));
      setServerError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <Modal title={test ? 'Редагування тест-кейса' : 'Новий тест-кейс'} onClose={onClose} wide>
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        {serverError ? <Alert>{serverError}</Alert> : null}
        <Field label="Назва (необов’язково)" htmlFor="tc-title" error={errors.title}>
          <input id="tc-title" className={inputClass(!!errors.title)} value={values.title} onChange={(e) => setValue('title', e.target.value)} placeholder="Наприклад: порожній масив" />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Вхідні дані (stdin)" htmlFor="tc-input" error={errors.input}>
            <textarea id="tc-input" rows={7} spellCheck={false} className={`${inputClass(!!errors.input)} font-mono text-xs`} value={values.input} onChange={(e) => setValue('input', e.target.value)} />
          </Field>
          <Field label="Очікуваний результат (stdout)" htmlFor="tc-expected" error={errors.expectedOutput} hint="Порівняння ігнорує пробіли в кінці рядків і порожні рядки наприкінці.">
            <textarea id="tc-expected" rows={7} spellCheck={false} className={`${inputClass(!!errors.expectedOutput)} font-mono text-xs`} value={values.expectedOutput} onChange={(e) => setValue('expectedOutput', e.target.value)} />
          </Field>
        </div>
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Field label="Бали за тест" htmlFor="tc-points" error={errors.points}>
            <input id="tc-points" inputMode="numeric" className={inputClass(!!errors.points)} value={values.points} onChange={(e) => setValue('points', e.target.value)} />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3">
            <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600" checked={values.isPublic} onChange={(e) => setValue('isPublic', e.target.checked)} />
            <span className="text-sm">
              <span className="block font-bold text-slate-800">Публічний тест</span>
              <span className="block text-xs text-slate-500">Видимий студенту як приклад. Приватні — лише для оцінювання.</span>
            </span>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="ghost" onClick={onClose}>Скасувати</Button>
          <Button type="submit" icon="save" loading={saving}>Зберегти тест-кейс</Button>
        </div>
      </form>
    </Modal>
  );
}
