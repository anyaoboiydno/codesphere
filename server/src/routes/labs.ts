/** Лабораторні роботи: CRUD для викладача , перегляд для студента тест-кейси, чернетки коду, попередній запуск та надсилання рішень.
 */
import { Router } from 'express';
import type { Language, Prisma } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import type { AuthUser } from '../middleware/auth';
import { draftQuerySchema, draftSchema, labSchema, runSchema, submitSchema, testCaseSchema } from '../schemas';
import { scheduleGrading } from '../services/grader';
import { runCustomInput } from '../services/sandbox';
import { asyncHandler, HttpError, parseId } from '../utils/http';

export const labsRouter = Router();
labsRouter.use(requireAuth);

const TEST_ORDER: Prisma.TestCaseOrderByWithRelationInput[] = [{ position: 'asc' }, { id: 'asc' }];

const MAX_CONCURRENT_RUNS_PER_USER = 2;
const activeRuns = new Map<number, number>();

interface LabLike {
  id: number;
  title: string;
  description: string;
  deadline: Date | null;
  timeLimitMs: number;
  memoryLimitMb: number;
  languages: Language[];
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
  author: { id: number; name: string };
  testCases: Array<{ isPublic: boolean; points: number }>;
}

function labSummary(lab: LabLike) {
  return {
    id: lab.id,
    title: lab.title,
    description: lab.description,
    deadline: lab.deadline,
    timeLimitMs: lab.timeLimitMs,
    memoryLimitMb: lab.memoryLimitMb,
    languages: lab.languages,
    published: lab.published,
    author: lab.author,
    testsTotal: lab.testCases.length,
    publicTests: lab.testCases.filter((test) => test.isPublic).length,
    totalPoints: lab.testCases.reduce((sum, test) => sum + test.points, 0),
    createdAt: lab.createdAt,
    updatedAt: lab.updatedAt,
  };
}

function canManage(user: AuthUser, authorId: number): boolean {
  return user.role === 'ADMIN' || user.id === authorId;
}

async function loadAccessibleLab(user: AuthUser, labId: number) {
  const lab = await prisma.lab.findUnique({
    where: { id: labId },
    include: { testCases: { orderBy: TEST_ORDER }, author: { select: { id: true, name: true } } },
  });
  if (!lab) throw new HttpError(404, 'Лабораторну роботу не знайдено');
  if (user.role === 'STUDENT' && !lab.published) throw new HttpError(404, 'Лабораторну роботу не знайдено');
  if (user.role === 'TEACHER' && lab.authorId !== user.id) throw new HttpError(403, 'Немає доступу до цієї лабораторної');
  return lab;
}

async function assertManageable(user: AuthUser, labId: number): Promise<void> {
  const lab = await prisma.lab.findUnique({ where: { id: labId }, select: { authorId: true } });
  if (!lab) throw new HttpError(404, 'Лабораторну роботу не знайдено');
  if (!canManage(user, lab.authorId)) throw new HttpError(403, 'Ви можете змінювати лише власні лабораторні');
}

// Список і деталі
labsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const where: Prisma.LabWhereInput =
      user.role === 'STUDENT' ? { published: true } : user.role === 'TEACHER' ? { authorId: user.id } : {};

    const labs = await prisma.lab.findMany({
      where,
      orderBy: { id: 'asc' },
      include: { testCases: { select: { isPublic: true, points: true } }, author: { select: { id: true, name: true } } },
    });

    // Для студента додаємо найкращий бал і кількість спроб за кожною лабораторною
    const progress = new Map<number, { bestScore: number; attempts: number }>();
    if (user.role === 'STUDENT') {
      const grouped = await prisma.submission.groupBy({
        by: ['labId'],
        where: { userId: user.id },
        _max: { score: true },
        _count: { _all: true },
      });
      for (const row of grouped) {
        progress.set(row.labId, { bestScore: row._max.score ?? 0, attempts: row._count._all });
      }
    }

    res.json(
      labs.map((lab) => ({
        ...labSummary(lab),
        ...(user.role === 'STUDENT' ? progress.get(lab.id) ?? { bestScore: 0, attempts: 0 } : {}),
      })),
    );
  }),
);

labsRouter.get(
  '/:labId',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const lab = await loadAccessibleLab(user, parseId(req.params.labId, 'id лабораторної'));
    const isStudent = user.role === 'STUDENT';

    res.json({
      ...labSummary(lab),
      // Приватні тести приховані від студента: видно лише їх існування та вагу в балах
      tests: lab.testCases.map((test) => {
        const hidden = isStudent && !test.isPublic;
        return {
          id: test.id,
          title: hidden ? '' : test.title,
          isPublic: test.isPublic,
          points: test.points,
          input: hidden ? null : test.input,
          expectedOutput: hidden ? null : test.expectedOutput,
        };
      }),
    });
  }),
);

//  CRUD лабораторних (викладач / адміністратор)
labsRouter.post(
  '/',
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const { deadline, languages, ...rest } = labSchema.parse(req.body);
    const lab = await prisma.lab.create({
      data: {
        ...rest,
        deadline: deadline ? new Date(deadline) : null,
        languages: Array.from(new Set(languages)),
        authorId: req.user!.id,
      },
    });
    res.status(201).json({ id: lab.id });
  }),
);

labsRouter.put(
  '/:labId',
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const labId = parseId(req.params.labId, 'id лабораторної');
    await assertManageable(req.user!, labId);

    const { deadline, languages, ...rest } = labSchema.parse(req.body);
    await prisma.lab.update({
      where: { id: labId },
      data: {
        ...rest,
        deadline: deadline ? new Date(deadline) : null,
        languages: { set: Array.from(new Set(languages)) },
      },
    });
    res.json({ ok: true });
  }),
);

/** Видалення лабораторної каскадно прибирає тест-кейси, рішення, результати та чернетки */
labsRouter.delete(
  '/:labId',
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const labId = parseId(req.params.labId, 'id лабораторної');
    await assertManageable(req.user!, labId);
    await prisma.lab.delete({ where: { id: labId } });
    res.status(204).end();
  }),
);

//  Тест-кейси
labsRouter.post(
  '/:labId/tests',
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const labId = parseId(req.params.labId, 'id лабораторної');
    await assertManageable(req.user!, labId);

    const data = testCaseSchema.parse(req.body);
    const position = await prisma.testCase.count({ where: { labId } });
    const created = await prisma.testCase.create({ data: { ...data, labId, position } });
    res.status(201).json(created);
  }),
);

labsRouter.put(
  '/:labId/tests/:testId',
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const labId = parseId(req.params.labId, 'id лабораторної');
    const testId = parseId(req.params.testId, 'id тесту');
    await assertManageable(req.user!, labId);

    const existing = await prisma.testCase.findFirst({ where: { id: testId, labId } });
    if (!existing) throw new HttpError(404, 'Тест-кейс не знайдено');

    const data = testCaseSchema.parse(req.body);
    const updated = await prisma.testCase.update({ where: { id: testId }, data });
    res.json(updated);
  }),
);

labsRouter.delete(
  '/:labId/tests/:testId',
  requireRole('TEACHER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const labId = parseId(req.params.labId, 'id лабораторної');
    const testId = parseId(req.params.testId, 'id тесту');
    await assertManageable(req.user!, labId);

    const existing = await prisma.testCase.findFirst({ where: { id: testId, labId } });
    if (!existing) throw new HttpError(404, 'Тест-кейс не знайдено');
    await prisma.testCase.delete({ where: { id: testId } });
    res.status(204).end();
  }),
);

// Чернетки коду
labsRouter.get(
  '/:labId/draft',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const lab = await loadAccessibleLab(user, parseId(req.params.labId, 'id лабораторної'));
    const { language } = draftQuerySchema.parse(req.query);

    const draft = await prisma.draft.findUnique({
      where: { userId_labId_language: { userId: user.id, labId: lab.id, language } },
    });
    res.json({ code: draft?.code ?? null, updatedAt: draft?.updatedAt ?? null });
  }),
);

labsRouter.put(
  '/:labId/draft',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const lab = await loadAccessibleLab(user, parseId(req.params.labId, 'id лабораторної'));
    const { language, code } = draftSchema.parse(req.body);

    await prisma.draft.upsert({
      where: { userId_labId_language: { userId: user.id, labId: lab.id, language } },
      update: { code },
      create: { userId: user.id, labId: lab.id, language, code },
    });
    res.json({ ok: true });
  }),
);

// Попередній запуск (без оцінювання)
labsRouter.post(
  '/:labId/run',
  asyncHandler(async (req, res) => {
    const lab = await loadAccessibleLab(req.user!, parseId(req.params.labId, 'id лабораторної'));
    const body = runSchema.parse(req.body);
    if (!lab.languages.includes(body.language)) {
      throw new HttpError(400, 'Ця мова програмування не дозволена для даної лабораторної');
    }

    const userId = req.user!.id;
    const current = activeRuns.get(userId) ?? 0;
    if (current >= MAX_CONCURRENT_RUNS_PER_USER) {
      throw new HttpError(429, 'Дочекайтесь завершення попередніх запусків');
    }
    activeRuns.set(userId, current + 1);
    try {
      const result = await runCustomInput(body.language, body.code, body.input, lab.timeLimitMs, lab.memoryLimitMb);
      res.json(result);
    } finally {
      const left = (activeRuns.get(userId) ?? 1) - 1;
      if (left <= 0) activeRuns.delete(userId);
      else activeRuns.set(userId, left);
    }
  }),
);

// Надсилання на повну перевірку
labsRouter.post(
  '/:labId/submissions',
  requireRole('STUDENT'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const lab = await loadAccessibleLab(user, parseId(req.params.labId, 'id лабораторної'));
    const body = submitSchema.parse(req.body);

    if (!lab.languages.includes(body.language)) {
      throw new HttpError(400, 'Ця мова програмування не дозволена для даної лабораторної');
    }
    if (lab.testCases.length === 0) {
      throw new HttpError(400, 'У лабораторної ще немає тест-кейсів — перевірка неможлива');
    }
    if (user.role === 'STUDENT' && lab.deadline && lab.deadline.getTime() < Date.now()) {
      throw new HttpError(403, 'Дедлайн минув: надсилання рішень закрито');
    }
    const inFlight = await prisma.submission.count({
      where: { userId: user.id, status: { in: ['PENDING', 'RUNNING'] } },
    });
    if (inFlight >= config.limits.maxInFlightSubmissionsPerUser) {
      throw new HttpError(429, 'Забагато рішень у черзі. Дочекайтесь завершення попередніх перевірок');
    }

    const maxScore = lab.testCases.reduce((sum, test) => sum + test.points, 0);
    
    const [submission] = await prisma.$transaction([
      prisma.submission.create({
        data: { userId: user.id, labId: lab.id, language: body.language, code: body.code, maxScore },
      }),
      prisma.draft.upsert({
        where: { userId_labId_language: { userId: user.id, labId: lab.id, language: body.language } },
        update: { code: body.code },
        create: { userId: user.id, labId: lab.id, language: body.language, code: body.code },
      }),
    ]);

    scheduleGrading(submission.id);
    res.status(202).json({ id: submission.id, status: submission.status });
  }),
);
