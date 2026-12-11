/** Автоматична перевірка рішень */
import type { SubmissionStatus, TestStatus } from '@prisma/client';
import { prisma } from '../db';
import { outputsMatch, truncate } from '../utils/text';
import { SandboxSession, sandboxSlots } from './sandbox';

const STORED_OUTPUT_CHARS = 4_000;

export function scheduleGrading(submissionId: number): void {
  sandboxSlots
    .run(() => gradeSubmission(submissionId))
    .catch((error: unknown) => console.error(`[grader] Збій перевірки рішення #${submissionId}:`, error));
}

export function gradingQueueStats(): { running: number; waiting: number } {
  return { running: sandboxSlots.activeCount, waiting: sandboxSlots.waitingCount };
}

interface ResultRow {
  submissionId: number;
  testCaseId: number;
  status: TestStatus;
  timeMs: number;
  memoryKb: number;
  points: number;
  actualOutput: string | null;
  stderr: string | null;
}

async function gradeSubmission(submissionId: number): Promise<void> {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { lab: { include: { testCases: { orderBy: [{ position: 'asc' }, { id: 'asc' }] } } } },
  });
  if (!submission) return;

  await prisma.submission.update({ where: { id: submissionId }, data: { status: 'RUNNING' } });

  const tests = submission.lab.testCases;
  const maxScore = tests.reduce((sum, test) => sum + test.points, 0);
  const session = new SandboxSession(
    submission.language,
    submission.code,
    submission.lab.timeLimitMs,
    submission.lab.memoryLimitMb,
  );

  try {
    const prepared = await session.prepare();

    if (!prepared.ok) {
      await prisma.$transaction([
        prisma.testResult.createMany({
          data: tests.map((test) => ({
            submissionId,
            testCaseId: test.id,
            status: 'COMPILATION_ERROR' as const,
            points: 0,
          })),
        }),
        prisma.submission.update({
          where: { id: submissionId },
          data: {
            status: 'COMPILATION_ERROR',
            score: 0,
            maxScore,
            compileLog: prepared.compileOutput,
            finishedAt: new Date(),
          },
        }),
      ]);
      return;
    }

    const rows: ResultRow[] = [];
    let score = 0;

    for (const test of tests) {
      const outcome = await session.runTest(test.input);

      // Порівняння stdout із еталоном — лише якщо програма завершилась коректно
      let status: TestStatus;
      if (outcome.verdict === 'OK') {
        status = outputsMatch(outcome.stdout, test.expectedOutput) ? 'PASSED' : 'WRONG_ANSWER';
      } else {
        status = outcome.verdict;
      }

      const points = status === 'PASSED' ? test.points : 0;
      score += points;
      rows.push({
        submissionId,
        testCaseId: test.id,
        status,
        timeMs: outcome.timeMs,
        memoryKb: outcome.memoryKb,
        points,
        actualOutput: truncate(outcome.stdout, STORED_OUTPUT_CHARS),
        stderr: outcome.stderr ? truncate(outcome.stderr, STORED_OUTPUT_CHARS) : null,
      });
    }

    await prisma.$transaction([
      prisma.testResult.createMany({ data: rows }),
      prisma.submission.update({
        where: { id: submissionId },
        data: { status: 'COMPLETED', score, maxScore, finishedAt: new Date() },
      }),
    ]);
  } catch (error) {
    // Збій інфраструктури (Docker недоступний, немає образу тощо) — не провина студента
    console.error(`[grader] Системна помилка під час перевірки #${submissionId}:`, error);
    const message = error instanceof Error ? error.message : 'Невідома помилка перевірки';
    const failed: SubmissionStatus = 'SYSTEM_ERROR';
    await prisma.submission
      .update({
        where: { id: submissionId },
        data: { status: failed, errorLog: truncate(message, 2_000), maxScore, finishedAt: new Date() },
      })
      .catch(() => undefined);
  } finally {
    await session.destroy();
  }
}

/** Після перезапуску сервера повертає в чергу рішення, перевірка яких не завершилась */
export async function recoverPendingSubmissions(): Promise<number> {
  const pending = await prisma.submission.findMany({
    where: { status: { in: ['PENDING', 'RUNNING'] } },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  if (pending.length === 0) return 0;
  await prisma.submission.updateMany({
    where: { id: { in: pending.map((item) => item.id) } },
    data: { status: 'PENDING' },
  });
  for (const item of pending) scheduleGrading(item.id);
  return pending.length;
}
