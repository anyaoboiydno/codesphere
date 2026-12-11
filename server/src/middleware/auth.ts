/**
 * Автентифікація та авторизація.
 */
import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../db';
import { asyncHandler, HttpError } from '../utils/http';

export type AuthUser = NonNullable<Request['user']>;

export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Потрібна автентифікація');

  let sessionId: string;
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof decoded === 'string' || typeof decoded.jti !== 'string') throw new Error('Некоректний payload');
    sessionId = decoded.jti;
  } catch {
    throw new HttpError(401, 'Недійсний або прострочений токен');
  }

  const session = await prisma.session.findUnique({ where: { id: sessionId }, include: { user: true } });
  if (!session || session.revokedAt !== null || session.expiresAt.getTime() < Date.now()) {
    throw new HttpError(401, 'Сесію завершено. Увійдіть знову');
  }
  if (session.user.blocked) throw new HttpError(403, 'Обліковий запис заблоковано');

  req.user = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    sessionId: session.id,
  };
  next();
});

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new HttpError(403, 'Недостатньо прав для цієї дії'));
      return;
    }
    next();
  };
}
