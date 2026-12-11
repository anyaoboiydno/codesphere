import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { Language } from '@prisma/client';
import { config } from '../config';
import { Semaphore } from '../utils/semaphore';
import { truncate } from '../utils/text';

export class SandboxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SandboxError';
  }
}

export const sandboxSlots = new Semaphore(config.sandbox.maxParallel);

export interface DockerResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  outputTruncated: boolean;
}

interface DockerOptions {
  input?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export function runDocker(args: string[], options: DockerOptions = {}): Promise<DockerResult> {
  const timeoutMs = options.timeoutMs ?? 30_000;
  const maxStdout = options.maxOutputBytes ?? config.sandbox.maxOutputBytes;
  const maxStderr = 256 * 1024;

  return new Promise<DockerResult>((resolve) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    let outBytes = 0;
    let errBytes = 0;
    let timedOut = false;
    let truncated = false;
    let settled = false;

    const finish = (code: number | null, extraStderr = ''): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8') + extraStderr,
        timedOut,
        outputTruncated: truncated,
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (truncated) return;
      out.push(chunk);
      outBytes += chunk.length;
      if (outBytes > maxStdout) {
        truncated = true;
        child.kill('SIGKILL');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      err.push(chunk);
      errBytes += chunk.length;
      while (err.length > 1 && errBytes - err[0].length >= maxStderr) {
        errBytes -= err[0].length;
        err.shift();
      }
    });

    child.on('error', (error) => finish(-1, `[docker] ${error.message}`));
    child.on('close', (code) => finish(code));
    child.stdin.on('error', () => undefined); 
    child.stdin.end(options.input ?? '');
  });
}

function describeDockerFailure(prefix: string, result: DockerResult): string {
  if (/ENOENT/.test(result.stderr)) return `${prefix}: docker CLI недоступний на сервері`;
  if (/Unable to find image|No such image|pull access denied/i.test(result.stderr)) {
    return `${prefix}: sandbox-образ не знайдено. Виконайте «docker compose up --build»`;
  }
  const detail = result.stderr.trim().split('\n').slice(-2).join(' ').slice(0, 300);
  return detail ? `${prefix}: ${detail}` : prefix;
}

interface LanguageSpec {
  sourceFile: string;
  prepareCommand: string[];
  runScript: (memoryLimitMb: number) => string;
}

const ADDRESS_SPACE_HEADROOM_MB = 64;
const addressSpaceKb = (memoryLimitMb: number): number => (memoryLimitMb + ADDRESS_SPACE_HEADROOM_MB) * 1024;

const SPECS: Record<Language, LanguageSpec> = {
  JAVASCRIPT: {
    sourceFile: 'main.js',
    prepareCommand: ['node', '--check', 'main.js'],
    // V8 резервує величезний віртуальний простір, тому ulimit -v не підходить — обмежуємо купу
    runScript: (mb) => `exec node --max-old-space-size=${mb} main.js`,
  },
  PYTHON: {
    sourceFile: 'main.py',
    prepareCommand: ['python3', '-c', 'import ast; ast.parse(open("main.py", encoding="utf-8").read(), "main.py")'],
    runScript: (mb) => `ulimit -v ${addressSpaceKb(mb)}; exec python3 main.py`,
  },
  CPP: {
    sourceFile: 'main.cpp',
    prepareCommand: ['g++', '-O2', '-std=c++17', '-pipe', '-o', 'prog', 'main.cpp'],
    runScript: (mb) => `ulimit -v ${addressSpaceKb(mb)}; exec ./prog`,
  },
};

export type RunVerdict = 'OK' | 'TIME_LIMIT_EXCEEDED' | 'MEMORY_LIMIT_EXCEEDED' | 'RUNTIME_ERROR';

export interface RunOutcome {
  verdict: RunVerdict;
  stdout: string;
  stderr: string;
  timeMs: number;
  memoryKb: number;
  exitCode: number | null;
}

export interface PrepareOutcome {
  ok: boolean;
  compileOutput: string;
}

const MEMORY_ERROR_PATTERN = /heap out of memory|MemoryError|std::bad_alloc|Cannot allocate memory|out of memory/i;
const STAT_LINE = /@@STAT ([0-9]+(?:\.[0-9]+)?) ([0-9]+)/g;

function extractStats(stderr: string): { found: boolean; timeMs: number; memoryKb: number; cleaned: string } {
  let found = false;
  let timeMs = 0;
  let memoryKb = 0;
  for (const match of stderr.matchAll(STAT_LINE)) {
    found = true;
    timeMs = Math.round(Number.parseFloat(match[1]) * 1000);
    memoryKb = Number.parseInt(match[2], 10);
  }
  const cleaned = stderr
    .replace(/@@STAT [0-9.]+ [0-9]+\n?/g, '')
    .replace(/Command (?:exited with non-zero status \d+|terminated by signal \d+)\n?/g, '')
    .trimEnd();
  return { found, timeMs, memoryKb, cleaned };
}

export class SandboxSession {
  private readonly name = `cs-${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  private created = false;
  private alive = false;
  private compileFailed = false;
  private compileOutput = '';

  constructor(
    private readonly language: Language,
    private readonly code: string,
    private readonly timeLimitMs: number,
    private readonly memoryLimitMb: number,
  ) {}

  async prepare(): Promise<PrepareOutcome> {
    await this.provision();
    return { ok: !this.compileFailed, compileOutput: this.compileOutput };
  }

  async runTest(input: string): Promise<RunOutcome> {
    const spec = SPECS[this.language];
    const timeoutSec = (this.timeLimitMs / 1000).toFixed(3);

    for (let attempt = 1; ; attempt += 1) {
      if (!this.alive) await this.provision();
      if (this.compileFailed) throw new SandboxError('Код не скомпільовано — запуск неможливий');

      const startedAt = Date.now();
      const result = await runDocker(
        [
          'exec', '-i', this.name,
          '/usr/bin/time', '-f', '@@STAT %e %M',
          'timeout', '-k', '1', timeoutSec,
          'sh', '-c', spec.runScript(this.memoryLimitMb),
        ],
        { input, timeoutMs: this.timeLimitMs + 10_000 },
      );

      const containerMissing =
        !result.timedOut && /Error response from daemon: .*(No such container|is not running|is paused)/i.test(result.stderr);
      if (containerMissing && attempt < 2) {
        this.alive = false;
        continue;
      }
      if (containerMissing) throw new SandboxError('Sandbox-контейнер став недоступним під час виконання');
      return this.interpret(result, Date.now() - startedAt);
    }
  }

  async destroy(): Promise<void> {
    this.alive = false;
    if (!this.created) return;
    await runDocker(['rm', '-f', this.name], { timeoutMs: 20_000 });
  }

  // Внутрішні методи

  private async provision(): Promise<void> {
    if (this.created) await runDocker(['rm', '-f', this.name], { timeoutMs: 20_000 });
    const { sandbox } = config;
    const spec = SPECS[this.language];
    const containerMemoryMb = Math.max(512, this.memoryLimitMb * 2 + 128);

    const started = await runDocker(
      [
        'run', '-d', '--rm', '--pull', 'never',
        '--name', this.name,
        '--label', 'codesphere.sandbox=1',
        '--network', 'none',
        '--memory', `${containerMemoryMb}m`,
        '--memory-swap', `${containerMemoryMb}m`,
        '--cpus', sandbox.cpus,
        '--pids-limit', String(sandbox.pidsLimit),
        '--read-only',
        '--tmpfs', '/sandbox:rw,exec,nosuid,nodev,size=64m,mode=1777',
        '--tmpfs', '/tmp:rw,exec,nosuid,nodev,size=64m,mode=1777',
        '--cap-drop', 'ALL',
        '--security-opt', 'no-new-privileges',
        '--ulimit', 'nofile=256:256',
        '--ulimit', 'fsize=33554432:33554432',
        '--user', '10001:10001',
        '-e', 'HOME=/tmp',
        '-w', '/sandbox',
        sandbox.images[this.language],
        'sleep', String(sandbox.containerLifetimeSec),
      ],
      { timeoutMs: 60_000 },
    );
    if (started.code !== 0) {
      throw new SandboxError(describeDockerFailure('Не вдалося запустити sandbox-контейнер', started));
    }
    this.created = true;
    this.alive = true;

    // Передаємо код через stdin контейнера (без bind-mount)
    const upload = await runDocker(['exec', '-i', this.name, 'sh', '-c', `cat > ${spec.sourceFile}`], {
      input: this.code,
      timeoutMs: 15_000,
    });
    if (upload.code !== 0) {
      await this.destroy();
      throw new SandboxError(describeDockerFailure('Не вдалося передати код у sandbox', upload));
    }
    this.compileFailed = false;
    this.compileOutput = '';
    const prepared = await runDocker(
      ['exec', this.name, 'timeout', '-k', '2', String(sandbox.compileTimeoutSec), ...spec.prepareCommand],
      { timeoutMs: (sandbox.compileTimeoutSec + 15) * 1000, maxOutputBytes: 256 * 1024 },
    );
    if (prepared.code === -1) {
      await this.destroy();
      throw new SandboxError(describeDockerFailure('Збій виклику docker', prepared));
    }
    if (prepared.timedOut || prepared.code === 124) {
      this.compileFailed = true;
      this.compileOutput = 'Перевищено допустимий час компіляції';
    } else if (prepared.code !== 0) {
      this.compileFailed = true;
      const log = `${prepared.stderr}${prepared.stdout}`.trim();
      this.compileOutput = truncate(log || `Компілятор завершився з кодом ${prepared.code}`, 8_000);
    }
  }

  private async interpret(result: DockerResult, wallMs: number): Promise<RunOutcome> {
    if (result.timedOut || result.outputTruncated) await this.destroy();

    const stats = extractStats(result.stderr);
    const timeMs = stats.found ? stats.timeMs : wallMs;
    const memoryKb = stats.found ? stats.memoryKb : 0;
    const exitCode = result.code;
    let stderr = stats.cleaned;
    let verdict: RunVerdict;

    const reachedTimeLimit = timeMs >= this.timeLimitMs - 20;

    if (result.outputTruncated) {
      verdict = 'RUNTIME_ERROR';
      stderr = `${stderr}\nПеревищено ліміт виводу (${Math.round(config.sandbox.maxOutputBytes / 1024)} КБ)`.trim();
    } else if (result.timedOut) {
      verdict = 'TIME_LIMIT_EXCEEDED';
    } else if (exitCode === 124 || (exitCode !== 0 && reachedTimeLimit)) {
      verdict = 'TIME_LIMIT_EXCEEDED';
    } else if (memoryKb > this.memoryLimitMb * 1024) {
      verdict = 'MEMORY_LIMIT_EXCEEDED';
    } else if (exitCode !== 0 && (MEMORY_ERROR_PATTERN.test(stderr) || exitCode === 137)) {
      verdict = 'MEMORY_LIMIT_EXCEEDED';
    } else if (exitCode !== 0) {
      verdict = 'RUNTIME_ERROR';
    } else {
      verdict = 'OK';
    }

    return { verdict, stdout: result.stdout, stderr, timeMs, memoryKb, exitCode };
  }
}

export interface CustomRunResult {
  status: 'OK' | 'COMPILATION_ERROR' | Exclude<RunVerdict, 'OK'>;
  stdout: string;
  stderr: string;
  timeMs: number;
  memoryKb: number;
}

export function runCustomInput(
  language: Language,
  code: string,
  input: string,
  timeLimitMs: number,
  memoryLimitMb: number,
): Promise<CustomRunResult> {
  return sandboxSlots.run(async (): Promise<CustomRunResult> => {
    const session = new SandboxSession(language, code, timeLimitMs, memoryLimitMb);
    try {
      const prepared = await session.prepare();
      if (!prepared.ok) {
        return { status: 'COMPILATION_ERROR', stdout: '', stderr: prepared.compileOutput, timeMs: 0, memoryKb: 0 };
      }
      const outcome = await session.runTest(input);
      return {
        status: outcome.verdict,
        stdout: truncate(outcome.stdout, 20_000),
        stderr: truncate(outcome.stderr, 8_000),
        timeMs: outcome.timeMs,
        memoryKb: outcome.memoryKb,
      };
    } finally {
      await session.destroy();
    }
  });
}

export async function cleanupStaleSandboxes(): Promise<number> {
  const listed = await runDocker(['ps', '-aq', '--filter', 'label=codesphere.sandbox=1'], { timeoutMs: 15_000 });
  if (listed.code !== 0) return 0;
  const ids = listed.stdout.split(/\s+/).filter(Boolean);
  if (ids.length === 0) return 0;
  await runDocker(['rm', '-f', ...ids], { timeoutMs: 60_000 });
  return ids.length;
}
