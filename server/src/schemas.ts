/**Схеми валідації вхідних даних */
import { z } from 'zod';
import { config } from './config';

const email = z.string().trim().toLowerCase().email('Некоректний email').max(254, 'Email занадто довгий');

const password = z
  .string()
  .min(8, 'Пароль має містити щонайменше 8 символів')
  .max(72, 'Пароль має містити не більше 72 символів')
  .regex(/[A-Za-z]/, 'Пароль має містити хоча б одну літеру')
  .regex(/\d/, 'Пароль має містити хоча б одну цифру');

const personName = z
  .string()
  .trim()
  .min(2, 'Ім’я має містити щонайменше 2 символи')
  .max(80, 'Ім’я має містити не більше 80 символів');

export const languageSchema = z.enum(['JAVASCRIPT', 'PYTHON', 'CPP']);
export const roleSchema = z.enum(['STUDENT', 'TEACHER', 'ADMIN']);

const optionalId = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.coerce.number().int().positive().optional(),
);

// Автентифікація
export const registerSchema = z.object({
  email,
  password,
  name: personName,
  // Роль ADMIN неможливо отримати самореєстрацією — лише через seed або панель адміністратора
  role: z.enum(['STUDENT', 'TEACHER']),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Введіть пароль').max(200),
});

export const profileSchema = z.object({ name: personName, email });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Введіть поточний пароль').max(200),
  newPassword: password,
});

// Лабораторні роботи
export const labSchema = z.object({
  title: z.string().trim().min(3, 'Назва має містити щонайменше 3 символи').max(120, 'Назва занадто довга'),
  description: z.string().trim().min(1, 'Додайте умову завдання').max(20_000, 'Умова занадто довга'),
  deadline: z.string().datetime({ message: 'Некоректна дата дедлайну' }).nullable().optional(),
  timeLimitMs: z.number().int().min(100, 'Time Limit: мінімум 100 мс').max(10_000, 'Time Limit: максимум 10 000 мс'),
  memoryLimitMb: z.number().int().min(16, 'Memory Limit: мінімум 16 МБ').max(1024, 'Memory Limit: максимум 1024 МБ'),
  languages: z.array(languageSchema).min(1, 'Оберіть щонайменше одну мову').max(3),
  published: z.boolean(),
});

export const testCaseSchema = z.object({
  title: z.string().trim().max(120, 'Назва тесту занадто довга').default(''),
  input: z.string().max(config.limits.maxTestChars, 'Вхідні дані занадто великі'),
  expectedOutput: z.string().max(config.limits.maxTestChars, 'Очікуваний результат занадто великий'),
  isPublic: z.boolean(),
  points: z.number().int().min(0, 'Бали не можуть бути від’ємними').max(1000, 'Максимум 1000 балів'),
});

// Код студента
const code = z.string().min(1, 'Код порожній').max(config.limits.maxCodeChars, 'Код занадто великий');

export const draftSchema = z.object({
  language: languageSchema,
  code: z.string().max(config.limits.maxCodeChars, 'Код занадто великий'),
});

export const runSchema = z.object({
  language: languageSchema,
  code,
  input: z.string().max(config.limits.maxTestChars, 'Вхідні дані занадто великі').default(''),
});

export const submitSchema = z.object({ language: languageSchema, code });

// Запити 
export const draftQuerySchema = z.object({ language: languageSchema });

export const submissionsQuerySchema = z.object({
  labId: optionalId,
  userId: optionalId,
  status: z.enum(['PENDING', 'RUNNING', 'COMPLETED', 'COMPILATION_ERROR', 'SYSTEM_ERROR']).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export const resultsQuerySchema = z.object({ labId: optionalId });

export const exportQuerySchema = z.object({
  format: z.enum(['csv', 'json']).default('csv'),
  labId: optionalId,
});

// Адміністрування
export const adminUserPatchSchema = z
  .object({ role: roleSchema.optional(), blocked: z.boolean().optional() })
  .refine((value) => value.role !== undefined || value.blocked !== undefined, {
    message: 'Вкажіть role або blocked',
  });
