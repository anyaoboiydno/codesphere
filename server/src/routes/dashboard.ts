/** Дані для дашборда */
import { Router } from 'express';
import type { SubmissionStatus } from '@prisma/client';
import { prisma } from '../db';
import { requireAuth } from '../middleware/auth';
import type { AuthUser } from '../middleware/auth';
import { asyncHandler } from '../utils/http';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    res.json(user.role === 'STUDENT' ? await studentDashboard(user.id) : await staffDashboard(user));
  }),
);

/** Середнє арифметичне, округлене до цілого (0 для порожнього набору). */
function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

// Студент
async function studentDashboard(userId: number) {
  const labs = await prisma.lab.findMany({
    where: { published: true },
    orderBy: { id: 'asc' },
    include: { testCases: { select: { points: true } } },
  });
  const submissions = await prisma.submission.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      labId: true,
      language: true,
      status: true,
      score: true,
      maxScore: true,
      createdAt: true,
      lab: { select: { id: true, title: true } },
    },
  });

  const best = new Map<number, number>();
  const attempts = new Map<number, number>();
  const lastStatus = new Map<number, SubmissionStatus>();
  for (const item of submissions) {
    best.set(item.labId, Math.max(best.get(item.labId) ?? 0, item.score));
    attempts.set(item.labId, (attempts.get(item.labId) ?? 0) + 1);
    if (!lastStatus.has(item.labId)) lastStatus.set(item.labId, item.status); // список відсортовано від новіших
  }

  const rows = labs.map((lab) => {
    const totalPoints = lab.testCases.reduce((sum, test) => sum + test.points, 0);
    const bestScore = best.get(lab.id) ?? 0;
    return {
      id: lab.id,
      title: lab.title,
      deadline: lab.deadline,
      timeLimitMs: lab.timeLimitMs,
      memoryLimitMb: lab.memoryLimitMb,
      languages: lab.languages,
      totalPoints,
      bestScore,
      attempts: attempts.get(lab.id) ?? 0,
      lastStatus: lastStatus.get(lab.id) ?? null,
      solved: totalPoints > 0 && bestScore >= totalPoints,
    };
  });

  return {
    role: 'STUDENT' as const,
    metrics: {
      availableLabs: rows.length,
      attempts: submissions.length,
      solvedLabs: rows.filter((row) => row.solved).length,
      avgScorePct: average(rows.filter((row) => row.totalPoints > 0).map((row) => (row.bestScore / row.totalPoints) * 100)),
    },
    labs: rows,
    recent: submissions.slice(0, 30),
  };
}

// Викладач / адміністратор
async function staffDashboard(user: AuthUser) {
  const labs = await prisma.lab.findMany({
    where: user.role === 'ADMIN' ? {} : { authorId: user.id },
    orderBy: { id: 'asc' },
    include: { testCases: { select: { isPublic: true, points: true } } },
  });
  const labIds = labs.map((lab) => lab.id);
  const submissions = await prisma.submission.findMany({
    where: { labId: { in: labIds }, user: { role: 'STUDENT' } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      labId: true,
      userId: true,
      language: true,
      status: true,
      score: true,
      maxScore: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true } },
      lab: { select: { id: true, title: true } },
    },
  });

  const bestByPair = new Map<string, { labId: number; userId: number; score: number }>();
  for (const item of submissions) {
    const key = `${item.userId}:${item.labId}`;
    const existing = bestByPair.get(key);
    if (!existing || item.score > existing.score) {
      bestByPair.set(key, { labId: item.labId, userId: item.userId, score: item.score });
    }
  }

  const totals = new Map<number, number>();
  for (const lab of labs) totals.set(lab.id, lab.testCases.reduce((sum, test) => sum + test.points, 0));
  const percents: number[] = [];
  let solvedPairs = 0;
  const percentsByLab = new Map<number, number[]>();
  for (const pair of bestByPair.values()) {
    const total = totals.get(pair.labId) ?? 0;
    if (total <= 0) continue;
    const percent = (pair.score / total) * 100;
    percents.push(percent);
    if (pair.score >= total) solvedPairs += 1;
    percentsByLab.set(pair.labId, [...(percentsByLab.get(pair.labId) ?? []), percent]);
  }

  const rows = labs.map((lab) => {
    const labSubmissions = submissions.filter((item) => item.labId === lab.id);
    return {
      id: lab.id,
      title: lab.title,
      deadline: lab.deadline,
      timeLimitMs: lab.timeLimitMs,
      memoryLimitMb: lab.memoryLimitMb,
      languages: lab.languages,
      published: lab.published,
      publicTests: lab.testCases.filter((test) => test.isPublic).length,
      privateTests: lab.testCases.filter((test) => !test.isPublic).length,
      totalPoints: totals.get(lab.id) ?? 0,
      submissionsCount: labSubmissions.length,
      studentsCount: new Set(labSubmissions.map((item) => item.userId)).size,
      avgScorePct: average(percentsByLab.get(lab.id) ?? []),
    };
  });

  return {
    role: user.role,
    metrics: {
      labs: labs.length,
      submissions: submissions.length,
      students: new Set(submissions.map((item) => item.userId)).size,
      avgScorePct: average(percents),
      passRatePct: bestByPair.size > 0 ? Math.round((solvedPairs * 100) / bestByPair.size) : 0,
    },
    labs: rows,
    recent: submissions.slice(0, 100),
  };
}
