/**
 * Профіль користувача: редагування особистих даних, зміна пароля та безпечний вихід
 * із системою (п. 4.1.2.2 ТЗ).
 */
import { useState } from 'react';
import type { FormEvent } from 'react';
import { PageHeading, PageShell } from '../components/Layout';
import { Alert, Badge, Button, Card, Field, inputClass } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, errorMessage } from '../lib/api';
import { formatDate, ROLE_LABEL } from '../lib/format';
import type { User } from '../lib/types';
import { fieldErrors, passwordChangeSchema, profileSchema, serverFieldErrors } from '../lib/validation';

type Message = { kind: 'success' | 'error'; text: string } | null;

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();

  const [profile, setProfile] = useState({ name: user?.name ?? '', email: user?.email ?? '' });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileMessage, setProfileMessage] = useState<Message>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordMessage, setPasswordMessage] = useState<Message>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

  const saveProfile = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setProfileMessage(null);
    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) {
      setProfileErrors(fieldErrors(parsed.error));
      return;
    }
    setProfileErrors({});
    setSavingProfile(true);
    try {
      setUser(await api.put<User>('/users/me', parsed.data));
      setProfileMessage({ kind: 'success', text: 'Профіль оновлено' });
    } catch (e) {
      if (e instanceof ApiError) setProfileErrors(serverFieldErrors(e.details));
      setProfileMessage({ kind: 'error', text: errorMessage(e) });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setPasswordMessage(null);
    const parsed = passwordChangeSchema.safeParse(passwords);
    if (!parsed.success) {
      setPasswordErrors(fieldErrors(parsed.error));
      return;
    }
    setPasswordErrors({});
    setSavingPassword(true);
    try {
      await api.put('/users/me/password', { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordMessage({ kind: 'success', text: 'Пароль змінено. Інші активні сесії завершено.' });
    } catch (e) {
      if (e instanceof ApiError) setPasswordErrors(serverFieldErrors(e.details));
      setPasswordMessage({ kind: 'error', text: errorMessage(e) });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <PageShell maxWidth="max-w-5xl">
      <PageHeading title="Профіль" subtitle="Особисті дані та безпека облікового запису" />

      <Card className="mb-6 flex flex-wrap items-center gap-4 p-5">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-500 text-xl font-extrabold text-white">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold text-slate-900">{user.name}</p>
          <p className="truncate text-sm text-slate-500">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone="info">{ROLE_LABEL[user.role]}</Badge>
            <span className="text-xs text-slate-500">Зареєстровано {formatDate(user.createdAt)}</span>
          </div>
        </div>
        <Button variant="secondary" icon="logout" onClick={() => void logout()}>Вийти з системи</Button>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-base font-extrabold text-slate-900">Особисті дані</h2>
          <form onSubmit={(event) => void saveProfile(event)} noValidate className="space-y-4">
            {profileMessage ? <Alert kind={profileMessage.kind}>{profileMessage.text}</Alert> : null}
            <Field label="Ім’я та прізвище" htmlFor="p-name" error={profileErrors.name}>
              <input id="p-name" className={inputClass(!!profileErrors.name)} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} autoComplete="name" />
            </Field>
            <Field label="Електронна пошта" htmlFor="p-email" error={profileErrors.email}>
              <input id="p-email" type="email" className={inputClass(!!profileErrors.email)} value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} autoComplete="email" />
            </Field>
            <Button type="submit" icon="save" loading={savingProfile}>Зберегти</Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-base font-extrabold text-slate-900">Зміна пароля</h2>
          <form onSubmit={(event) => void changePassword(event)} noValidate className="space-y-4">
            {passwordMessage ? <Alert kind={passwordMessage.kind}>{passwordMessage.text}</Alert> : null}
            <Field label="Поточний пароль" htmlFor="pw-current" error={passwordErrors.currentPassword}>
              <input id="pw-current" type="password" autoComplete="current-password" className={inputClass(!!passwordErrors.currentPassword)} value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
            </Field>
            <Field label="Новий пароль" htmlFor="pw-new" error={passwordErrors.newPassword} hint="Мінімум 8 символів, літера та цифра">
              <input id="pw-new" type="password" autoComplete="new-password" className={inputClass(!!passwordErrors.newPassword)} value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
            </Field>
            <Field label="Підтвердження нового пароля" htmlFor="pw-confirm" error={passwordErrors.confirm}>
              <input id="pw-confirm" type="password" autoComplete="new-password" className={inputClass(!!passwordErrors.confirm)} value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
            </Field>
            <Button type="submit" icon="lock" loading={savingPassword}>Змінити пароль</Button>
          </form>
        </Card>
      </div>
    </PageShell>
  );
}
