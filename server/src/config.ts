import type { Language } from '@prisma/client';

function readNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const DEFAULT_JWT_SECRET = 'dev-only-secret-change-me';

export const config = {
  port: readNumber('PORT', 4000),

  jwtSecret: process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET,
  usesDefaultJwtSecret: (process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET) === DEFAULT_JWT_SECRET,
  /** Час життя токена/сесії, секунди (за замовчуванням 12 годин) */
  jwtTtlSeconds: readNumber('JWT_TTL_SECONDS', 12 * 60 * 60),

  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  bcryptRounds: readNumber('BCRYPT_ROUNDS', 10),

  /** захист від надмірно великих запитів */
  limits: {
    maxCodeChars: 100_000,
    maxTestChars: 200_000,
    maxInFlightSubmissionsPerUser: 3,
  },

  /** Параметри ізольованого виконання коду */
  sandbox: {
    maxParallel: Math.max(1, readNumber('SANDBOX_MAX_PARALLEL', 2)),
    cpus: process.env.SANDBOX_CPUS ?? '1.0',
    pidsLimit: readNumber('SANDBOX_PIDS_LIMIT', 128),
    containerLifetimeSec: 600,
    compileTimeoutSec: readNumber('SANDBOX_COMPILE_TIMEOUT_SEC', 30),
    maxOutputBytes: 1024 * 1024,
    images: {
      JAVASCRIPT: process.env.SANDBOX_IMAGE_NODE ?? 'codesphere-sandbox-node:latest',
      PYTHON: process.env.SANDBOX_IMAGE_PYTHON ?? 'codesphere-sandbox-python:latest',
      CPP: process.env.SANDBOX_IMAGE_CPP ?? 'codesphere-sandbox-cpp:latest',
    } satisfies Record<Language, string>,
  },
};
