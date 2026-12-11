/** відомість та її експорт */
import { Router } from 'express';
import { prisma } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import type { AuthUser } from '../middleware/auth';
import { exportQuerySchema, resultsQuerySchema } from '../schemas';
import { asyncHandler } from '../utils/http';
import { toCsv } from '../utils/text';

export const resultsRouter = Router();
resultsRouter.use(requireAuth, requireRole('TEACHER', 'ADMIN'));

interface ResultRow {
  studentId: number;
  studentName: string;
  studentEmail: string;
  labId: number;
  labTitle: string;
  attempts: number;
  bestScore: number;
  maxScore: number;
  percent: number;
  bestSubmissionId: number | null;
  lastSubmittedAt: Date | null;
}

/** Агрегує найкращий результат кожного студента за кожною лабораторною. */
async function buildResultRows(user: AuthUser, labId?: number) {
  const labs = await prisma.lab.findMany({
    where: {
      ...(user.role === 'ADMIN' ? {} : { authorId: user.id }),
      ...(labId !== undefined ? { id: labId } : {}),
    },
    orderBy: { id: 'asc' },
    select: { id: true, title: true, testCases: { select: { points: true } } },
  });
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, email: true },
  });
  const submissions = await prisma.submission.findMany({
    where: { labId: { in: labs.map((lab) => lab.id) }, user: { role: 'STUDENT' } },
    select: { id: true, userId: true, labId: true, score: true, createdAt: true },
  });

  interface Aggregate {
    attempts: number;
    best: number;
    bestId: number | null;
    last: Date | null;
  }
  const aggregates = new Map<string, Aggregate>();
  for (const item of submissions) {
    const key = `${item.userId}:${item.labId}`;
    const entry = aggregates.get(key) ?? { attempts: 0, best: -1, bestId: null, last: null };
    entry.attempts += 1;
    // Найкращою вважається спроба з максимальним балом (за рівності — пізніша)
    if (item.score > entry.best || (item.score === entry.best && item.id > (entry.bestId ?? 0))) {
      entry.best = item.score;
      entry.bestId = item.id;
    }
    if (entry.last === null || item.createdAt.getTime() > entry.last.getTime()) entry.last = item.createdAt;
    aggregates.set(key, entry);
  }

  const rows: ResultRow[] = [];
  for (const lab of labs) {
    const maxScore = lab.testCases.reduce((sum, test) => sum + test.points, 0);
    for (const student of students) {
      const entry = aggregates.get(`${student.id}:${lab.id}`);
      const bestScore = entry && entry.best >= 0 ? entry.best : 0;
      rows.push({
        studentId: student.id,
        studentName: student.name,
        studentEmail: student.email,
        labId: lab.id,
        labTitle: lab.title,
        attempts: entry?.attempts ?? 0,
        bestScore,
        maxScore,
        percent: maxScore > 0 ? Math.round((bestScore * 100) / maxScore) : 0,
        bestSubmissionId: entry?.bestId ?? null,
        lastSubmittedAt: entry?.last ?? null,
      });
    }
  }
  return {
    labs: labs.map((lab) => ({
      id: lab.id,
      title: lab.title,
      maxScore: lab.testCases.reduce((sum, test) => sum + test.points, 0),
    })),
    rows,
  };
}

resultsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { labId } = resultsQuerySchema.parse(req.query);
    res.json(await buildResultRows(req.user!, labId));
  }),
);

/** Експорт підсумкової відомості у файл CSV (UTF-8 з BOM, роздільник «;») або JSON. */
resultsRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { format, labId } = exportQuerySchema.parse(req.query);
    const { rows } = await buildResultRows(req.user!, labId);
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="codesphere-results-${stamp}.json"`);
      res.send(JSON.stringify(rows, null, 2));
      return;
    }

    const header = ['Студент', 'Email', 'Лабораторна', 'Спроб', 'Найкращий бал', 'Максимум', 'Відсоток', 'Остання спроба'];
    const body = rows.map((row) => [
      row.studentName,
      row.studentEmail,
      row.labTitle,
      row.attempts,
      row.bestScore,
      row.maxScore,
      row.percent,
      row.lastSubmittedAt ? row.lastSubmittedAt.toISOString() : '',
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="codesphere-results-${stamp}.csv"`);
    res.send(`\uFEFF${toCsv([header, ...body])}`);
  }),
);
