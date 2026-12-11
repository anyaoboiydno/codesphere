import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../db';
import { requireAuth } from '../middleware/auth';
import { loginSchema, registerSchema } from '../schemas';
import { asyncHandler, HttpError } from '../utils/http';
import { toPublicUser } from '../utils/serializers';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Забагато спроб. Спробуйте пізніше' },
});

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', config.bcryptRounds);

async function openSession(user: { id: number; role: Role }, userAgent: string | undefined): Promise<string> {
  const sessionId = randomUUID();
  await prisma.session.create({
    data: {
      id: sessionId,
      userId: user.id,
      userAgent: userAgent?.slice(0, 255),
      expiresAt: new Date(Date.now() + config.jwtTtlSeconds * 1000),
    },
  });
  return jwt.sign({ role: user.role }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    jwtid: sessionId,
    expiresIn: config.jwtTtlSeconds,
  });
}

authRouter.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new HttpError(409, 'Користувач із таким email уже зареєстрований');

    const passwordHash = await bcrypt.hash(data.password, config.bcryptRounds);
    const user = await prisma.user.create({
      data: { email: data.email, name: data.name, role: data.role, passwordHash },
    });
    const token = await openSession(user, req.headers['user-agent']);
    res.status(201).json({ token, user: toPublicUser(user) });
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    const passwordValid = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordValid) throw new HttpError(401, 'Невірний email або пароль');
    if (user.blocked) throw new HttpError(403, 'Обліковий запис заблоковано адміністратором');

    const token = await openSession(user, req.headers['user-agent']);
    res.json({ token, user: toPublicUser(user) });
  }),
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.session.update({ where: { id: req.user!.sessionId }, data: { revokedAt: new Date() } });
    res.status(204).end();
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    res.json(toPublicUser(user));
  }),
);
