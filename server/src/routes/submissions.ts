/** Перегляд надісланих рішень та звітів автоматичної перевірки.
 * Студент бачить лише власні рішення; викладач — рішення студентів зі своїх лабораторних; адміністратор — усі .*/
import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { requireAuth } from '../middleware/auth';
import { submissionsQuerySchema } from '../schemas';
import { asyncHandler, HttpError, parseId } from '../utils/http';

export const submissionsRouter = Router();
submissionsRouter.use(requireAuth);

/** Список рішень */
submissionsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const query = submissionsQuerySchema.parse(req.query);

    const where: Prisma.SubmissionWhereInput = {};
    if (query.labId !== undefined) where.labId = query.labId;
    if (query.status !== undefined) where.status = query.status;

    if (user.role === 'STUDENT') {
      where.userId = user.id;
    } else {
      if (user.role === 'TEACHER') {
  where.lab = { authorId: user.id };
  where.user = { role: 'STUDENT', ...(query.userId !== undefined ? { id: query.userId } : {}) };
}

      if (query.userId !== undefined) where.userId = query.userId;
      else where.user = { role: 'STUDENT' };
    }

    const items = await prisma.submission.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: query.limit,
      select: {
        id: true,
        createdAt: true,
        language: true,
        status: true,
        score: true,
        maxScore: true,
        user: { select: { id: true, name: true, email: true } },
        lab: { select: { id: true, title: true } },
      },
    });
    res.json(items);
  }),
);

/** звіт*/
submissionsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const id = parseId(req.params.id, 'id рішення');

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        lab: { select: { id: true, title: true, timeLimitMs: true, memoryLimitMb: true, authorId: true } },
        results: {
          include: { testCase: true },
          orderBy: [{ testCase: { position: 'asc' } }, { id: 'asc' }],
        },
      },
    });
    if (!submission) throw new HttpError(404, 'Рішення не знайдено');

    const isOwner = submission.userId === user.id;
    const isLabAuthor = user.role === 'TEACHER' && submission.lab.authorId === user.id;
    if (!isOwner && !isLabAuthor && user.role !== 'ADMIN') {
      throw new HttpError(403, 'Немає доступу до цього рішення');
    }

    // Студенту не показуємо дані ПРИВАТНИХ тестів
    const hidePrivate = user.role === 'STUDENT';

    res.json({
      id: submission.id,
      createdAt: submission.createdAt,
      finishedAt: submission.finishedAt,
      language: submission.language,
      status: submission.status,
      score: submission.score,
      maxScore: submission.maxScore,
      compileLog: submission.compileLog,
      errorLog: submission.errorLog,
      code: submission.code,
      user: submission.user,
      lab: {
        id: submission.lab.id,
        title: submission.lab.title,
        timeLimitMs: submission.lab.timeLimitMs,
        memoryLimitMb: submission.lab.memoryLimitMb,
      },
      results: submission.results.map((result) => {
        const hidden = hidePrivate && !result.testCase.isPublic;
        return {
          id: result.id,
          testCaseId: result.testCaseId,
          title: hidden ? '' : result.testCase.title,
          isPublic: result.testCase.isPublic,
          status: result.status,
          timeMs: result.timeMs,
          memoryKb: result.memoryKb,
          points: result.points,
          maxPoints: result.testCase.points,
          input: hidden ? null : result.testCase.input,
          expectedOutput: hidden ? null : result.testCase.expectedOutput,
          actualOutput: hidden ? null : result.actualOutput,
          stderr: hidden ? null : result.stderr,
        };
      }),
    });
  }),
);
