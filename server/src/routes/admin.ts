/** Адміністрування */
import os from 'node:os';
import { Router } from 'express';
import { prisma } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { adminUserPatchSchema } from '../schemas';
import { checkDatabase, checkDocker } from '../services/monitoring';
import { gradingQueueStats } from '../services/grader';
import { asyncHandler, HttpError, parseId } from '../utils/http';
import { toPublicUser } from '../utils/serializers';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: { id: 'asc' },
      include: { _count: { select: { submissions: true, labs: true } } },
    });
    res.json(
      users.map((user) => ({
        ...toPublicUser(user),
        submissions: user._count.submissions,
        labs: user._count.labs,
      })),
    );
  }),
);

adminRouter.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'id користувача');
    const patch = adminUserPatchSchema.parse(req.body);
    if (id === req.user!.id) {
      throw new HttpError(400, 'Не можна змінювати власну роль або блокувати власний акаунт');
    }
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw new HttpError(404, 'Користувача не знайдено');

    if (patch.blocked === true) {
      const [updated] = await prisma.$transaction([
        prisma.user.update({ where: { id }, data: patch }),
        prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }),
      ]);
      res.json(toPublicUser(updated));
      return;
    }
    const updated = await prisma.user.update({ where: { id }, data: patch });
    res.json(toPublicUser(updated));
  }),
);

adminRouter.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'id користувача');
    if (id === req.user!.id) throw new HttpError(400, 'Не можна видалити власний акаунт');
    const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw new HttpError(404, 'Користувача не знайдено');
    await prisma.user.delete({ where: { id } });
    res.status(204).end();
  }),
);

adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [database, docker] = await Promise.all([checkDatabase(), checkDocker()]);
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    let counts: Record<string, unknown> | null = null;
    if (database.ok) {
      const [usersByRole, labs, submissionsTotal, submissionsLast24h, byStatus, activeSessions] = await Promise.all([
        prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
        prisma.lab.count(),
        prisma.submission.count(),
        prisma.submission.count({ where: { createdAt: { gte: since } } }),
        prisma.submission.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.session.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
      ]);
      counts = {
        usersByRole: Object.fromEntries(usersByRole.map((row) => [row.role, row._count._all])),
        labs,
        submissionsTotal,
        submissionsLast24h,
        submissionsByStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
        activeSessions,
      };
    }

    res.json({
      time: new Date().toISOString(),
      database,
      docker,
      queue: gradingQueueStats(),
      counts,
      server: {
        uptimeSec: Math.round(process.uptime()),
        rssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        loadAvg: os.loadavg().map((value) => Number(value.toFixed(2))),
        node: process.version,
      },
    });
  }),
);
