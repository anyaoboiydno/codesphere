/**
 * Схеми валідації форм на клієнті (Zod). Вони дублюють серверні правила,
 * щоб користувач одразу бачив помилки (п. 4.1.3 ТЗ: валідація на обох сторонах).
 */
import { z } from 'zod';

const email = z.string().trim().min(1, 'Введіть email').email('Некоректний email');

const password = z
  .string()
  .min(8, 'Мінімум 8 символів')
  .max(72, 'Максимум 72 символи')
  .regex(/[A-Za-z]/, 'Додайте хоча б одну літеру')
  .regex(/\d/, 'Додайте хоча б одну цифру');

const personName = z.string().trim().min(2, 'Мінімум 2 символи').max(80, 'Максимум 80 символів');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Введіть пароль'),
});

export const registerSchema = z
  .object({
    name: personName,
    email,
    password,
    confirm: z.string(),
    role: z.enum(['STUDENT', 'TEACHER']),
  })
  .refine((value) => value.password === value.confirm, { path: ['confirm'], message: 'Паролі не збігаються' });

export const profileSchema = z.object({ name: personName, email });

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Введіть поточний пароль'),
    newPassword: password,
    confirm: z.string(),
  })
  .refine((value) => value.newPassword === value.confirm, { path: ['confirm'], message: 'Паролі не збігаються' });

export const labFormSchema = z.object({
  title: z.string().trim().min(3, 'Мінімум 3 символи').max(120, 'Максимум 120 символів'),
  description: z.string().trim().min(1, 'Додайте умову завдання').max(20000, 'Умова занадто довга'),
  deadline: z.string(),
  timeLimitMs: z.coerce.number({ invalid_type_error: 'Вкажіть число' }).int('Ціле число').min(100, 'Мінімум 100 мс').max(10000, 'Максимум 10 000 мс'),
  memoryLimitMb: z.coerce.number({ invalid_type_error: 'Вкажіть число' }).int('Ціле число').min(16, 'Мінімум 16 МБ').max(1024, 'Максимум 1024 МБ'),
  languages: z.array(z.enum(['JAVASCRIPT', 'PYTHON', 'CPP'])).min(1, 'Оберіть щонайменше одну мову'),
  published: z.boolean(),
});

export const testCaseFormSchema = z.object({
  title: z.string().trim().max(120, 'Максимум 120 символів'),
  input: z.string().max(200000, 'Занадто багато даних'),
  expectedOutput: z.string().max(200000, 'Занадто багато даних'),
  isPublic: z.boolean(),
  points: z.coerce.number({ invalid_type_error: 'Вкажіть число' }).int('Ціле число').min(0, 'Не менше 0').max(1000, 'Не більше 1000'),
});

/** Перетворює помилки Zod на словник «поле -> перше повідомлення». */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!(key in result)) result[key] = issue.message;
  }
  return result;
}

/** Перетворює перелік помилок валідації сервера на такий самий словник. */
export function serverFieldErrors(details?: Array<{ path: string; message: string }>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const item of details ?? []) {
    if (!(item.path in result)) result[item.path] = item.message;
  }
  return result;
}
