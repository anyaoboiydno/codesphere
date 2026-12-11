/**
 * Контекст автентифікації: поточний користувач, вхід, реєстрація та безпечний вихід.
 * Токен зберігається в localStorage; при старті застосунок перевіряє його запитом /auth/me.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api';
import type { AuthResponse, Role, User } from '../lib/types';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: Extract<Role, 'STUDENT' | 'TEACHER'>;
}

interface AuthState {
  user: User | null;
  /** true, поки триває первинна перевірка токена */
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  /** Оновлює дані користувача в контексті (після редагування профілю) */
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(getToken() !== null);

  // Якщо сервер відхилив токен (сесію завершено, акаунт заблоковано) — очищаємо стан
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
  }, []);

  // Первинна перевірка збереженого токена
  useEffect(() => {
    if (getToken() === null) return;
    api
      .get<User>('/auth/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<AuthResponse>('/auth/login', { email, password });
    setToken(response.token);
    setUser(response.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const response = await api.post<AuthResponse>('/auth/register', payload);
    setToken(response.token);
    setUser(response.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout'); // сервер відкликає поточну сесію
    } catch {
      // навіть якщо сервер недоступний, локальну сесію завершуємо
    }
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, register, logout, setUser }),
    [user, loading, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Хук доступу до контексту автентифікації. */
export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth має використовуватись усередині AuthProvider');
  return context;
}
