/** Централізована обробка помилок */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { HttpError } from '../utils/http';
import { SandboxError } from '../services/sandbox';

/** Відповідь на запити до неіснуючих маршрутів API. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Маршрут не знайдено' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Помилки валідації вхідних даних (Zod)
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Некоректні дані запиту',
      details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Sandbox/Docker недоступний
  if (err instanceof SandboxError) {
    res.status(503).json({ error: err.message });
    return;
  }
  // Відомі помилки Prisma
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ error: 'Запис із такими даними вже існує' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: 'Запис не знайдено' });
      return;
    }
  }
  // Помилки body-parser: некоректний JSON або надто великий запит
  const bodyError = err as { type?: string };
  if (bodyError && bodyError.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Некоректний JSON у тілі запиту' });
    return;
  }
  if (bodyError && bodyError.type === 'entity.too.large') {
    res.status(413).json({ error: 'Запит завеликий' });
    return;
  }

  console.error('[error]', err);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
};
