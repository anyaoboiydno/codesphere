import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config';
import { prisma } from './db';
import { errorHandler, notFoundHandler } from './middleware/error';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { dashboardRouter } from './routes/dashboard';
import { labsRouter } from './routes/labs';
import { resultsRouter } from './routes/results';
import { submissionsRouter } from './routes/submissions';
import { usersRouter } from './routes/users';
import { recoverPendingSubmissions } from './services/grader';
import { checkDatabase } from './services/monitoring';
import { cleanupStaleSandboxes } from './services/sandbox';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  const database = await checkDatabase();
  res.status(database.ok ? 200 : 503).json({
    status: database.ok ? 'ok' : 'degraded',
    database: database.ok,
    time: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/labs', labsRouter);
app.use('/api/submissions', submissionsRouter);
app.use('/api/results', resultsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/admin', adminRouter);

app.use('/api', notFoundHandler);
app.use(errorHandler);

async function bootstrap(): Promise<void> {
  if (config.usesDefaultJwtSecret) {
    console.warn('[security] Використовується типовий JWT_SECRET. Задайте власний секрет у змінній оточення JWT_SECRET.');
  }
  await prisma.$connect();

  const removed = await cleanupStaleSandboxes().catch(() => 0);
  if (removed > 0) console.log(`[startup] Видалено залишкових sandbox-контейнерів: ${removed}`);
  const recovered = await recoverPendingSubmissions();
  if (recovered > 0) console.log(`[startup] Відновлено незавершених перевірок: ${recovered}`);

  // Видаляємо прострочені сесії зараз і щогодини
  const purgeSessions = (): void => {
    prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => undefined);
  };
  purgeSessions();
  setInterval(purgeSessions, 60 * 60 * 1000).unref();

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[startup] CodeSphere API слухає порт ${config.port}`);
  });

  const shutdown = (signal: string): void => {
    console.log(`[shutdown] Отримано ${signal}, завершуємо роботу...`);
    server.close(() => {
      prisma.$disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error: unknown) => {
  console.error('[fatal] Не вдалося запустити сервер:', error);
  process.exit(1);
});
