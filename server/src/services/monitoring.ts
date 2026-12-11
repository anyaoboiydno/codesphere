import { config } from '../config';
import { prisma } from '../db';
import { runDocker } from './sandbox';

export interface DatabaseHealth {
  ok: boolean;
  latencyMs: number | null;
  error?: string;
}

export interface DockerHealth {
  ok: boolean;
  version: string | null;
  runningSandboxes: number;
  images: Array<{ language: string; image: string; present: boolean }>;
  error?: string;
}

export async function checkDatabase(): Promise<DatabaseHealth> {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: null,
      error: error instanceof Error ? error.message.slice(0, 200) : 'невідома помилка',
    };
  }
}

export async function checkDocker(): Promise<DockerHealth> {
  const version = await runDocker(['version', '--format', '{{.Server.Version}}'], { timeoutMs: 8_000 });
  if (version.code !== 0) {
    return {
      ok: false,
      version: null,
      runningSandboxes: 0,
      images: [],
      error: (version.stderr.trim() || 'Docker-демон недоступний').slice(0, 200),
    };
  }

  const running = await runDocker(['ps', '-q', '--filter', 'label=codesphere.sandbox=1'], { timeoutMs: 8_000 });
  const images = await Promise.all(
    Object.entries(config.sandbox.images).map(async ([language, image]) => {
      const inspected = await runDocker(['image', 'inspect', '--format', '{{.Id}}', image], { timeoutMs: 8_000 });
      return { language, image, present: inspected.code === 0 };
    }),
  );

  return {
    ok: images.every((item) => item.present),
    version: version.stdout.trim(),
    runningSandboxes: running.stdout.split(/\s+/).filter(Boolean).length,
    images,
  };
}
