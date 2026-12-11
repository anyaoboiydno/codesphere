/** Редагування власного профілю та зміна пароля */
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { config } from '../config';
import { prisma } from '../db';
import { requireAuth } from '../middleware/auth';
import { changePasswordSchema, profileSchema } from '../schemas';
import { asyncHandler, HttpError } from '../utils/http';
import { toPublicUser } from '../utils/serializers';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.put(
  '/me',
  asyncHandler(async (req, res) => {
    const data = profileSchema.parse(req.body);
    const taken = await prisma.user.findFirst({ where: { email: data.email, NOT: { id: req.user!.id } } });
    if (taken) throw new HttpError(409, 'Цей email уже використовується іншим користувачем');

    const user = await prisma.user.update({ where: { id: req.user!.id }, data });
    res.json(toPublicUser(user));
  }),
);

usersRouter.put(
  '/me/password',
  asyncHandler(async (req, res) => {
    const data = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });

    const currentValid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!currentValid) throw new HttpError(400, 'Поточний пароль введено невірно');

    const passwordHash = await bcrypt.hash(data.newPassword, config.bcryptRounds);
    // Транзакція: зміна пароля і завершення всіх інших сесій виконуються атомарно
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null, NOT: { id: req.user!.sessionId } },
        data: { revokedAt: new Date() },
      }),
    ]);
    res.status(204).end();
  }),
);
