/** Типи даних, що відповідають відповідям REST API сервера. */

export type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';
export type Language = 'JAVASCRIPT' | 'PYTHON' | 'CPP';
export type TestStatus =
  | 'PASSED'
  | 'WRONG_ANSWER'
  | 'COMPILATION_ERROR'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'RUNTIME_ERROR';
export type SubmissionStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'COMPILATION_ERROR' | 'SYSTEM_ERROR';
export type RunStatus = 'OK' | 'COMPILATION_ERROR' | 'TIME_LIMIT_EXCEEDED' | 'MEMORY_LIMIT_EXCEEDED' | 'RUNTIME_ERROR';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  blocked: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// ------------------------------------------------------------------ Лабораторні
export interface LabSummary {
  id: number;
  title: string;
  description: string;
  deadline: string | null;
  timeLimitMs: number;
  memoryLimitMb: number;
  languages: Language[];
  published: boolean;
  author: { id: number; name: string };
  testsTotal: number;
  publicTests: number;
  totalPoints: number;
  createdAt: string;
  updatedAt: string;
  /** Лише для студента */
  bestScore?: number;
  attempts?: number;
}

export interface LabTest {
  id: number;
  title: string;
  isPublic: boolean;
  points: number;
  /** null — приватний тест, прихований від студента */
  input: string | null;
  expectedOutput: string | null;
}

export interface LabDetail extends LabSummary {
  tests: LabTest[];
}

export interface RunResult {
  status: RunStatus;
  stdout: string;
  stderr: string;
  timeMs: number;
  memoryKb: number;
}

// ------------------------------------------------------------------ Рішення
export interface SubmissionListItem {
  id: number;
  createdAt: string;
  language: Language;
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  user: { id: number; name: string; email: string };
  lab: { id: number; title: string };
}

export interface SubmissionResult {
  id: number;
  testCaseId: number;
  title: string;
  isPublic: boolean;
  status: TestStatus;
  timeMs: number;
  memoryKb: number;
  points: number;
  maxPoints: number;
  input: string | null;
  expectedOutput: string | null;
  actualOutput: string | null;
  stderr: string | null;
}

export interface SubmissionDetail {
  id: number;
  createdAt: string;
  finishedAt: string | null;
  language: Language;
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  compileLog: string | null;
  errorLog: string | null;
  code: string;
  user: { id: number; name: string; email: string };
  lab: { id: number; title: string; timeLimitMs: number; memoryLimitMb: number };
  results: SubmissionResult[];
}

// ------------------------------------------------------------------ Дашборд
export interface StudentLabRow {
  id: number;
  title: string;
  deadline: string | null;
  timeLimitMs: number;
  memoryLimitMb: number;
  languages: Language[];
  totalPoints: number;
  bestScore: number;
  attempts: number;
  lastStatus: SubmissionStatus | null;
  solved: boolean;
}

export interface StudentRecentItem {
  id: number;
  labId: number;
  language: Language;
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  createdAt: string;
  lab: { id: number; title: string };
}

export interface StudentDashboard {
  role: 'STUDENT';
  metrics: { availableLabs: number; attempts: number; solvedLabs: number; avgScorePct: number };
  labs: StudentLabRow[];
  recent: StudentRecentItem[];
}

export interface StaffLabRow {
  id: number;
  title: string;
  deadline: string | null;
  timeLimitMs: number;
  memoryLimitMb: number;
  languages: Language[];
  published: boolean;
  publicTests: number;
  privateTests: number;
  totalPoints: number;
  submissionsCount: number;
  studentsCount: number;
  avgScorePct: number;
}

export interface StaffDashboard {
  role: 'TEACHER' | 'ADMIN';
  metrics: { labs: number; submissions: number; students: number; avgScorePct: number; passRatePct: number };
  labs: StaffLabRow[];
  recent: SubmissionListItem[];
}

export type DashboardData = StudentDashboard | StaffDashboard;

// ------------------------------------------------------------------ Відомість
export interface ResultRow {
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
  lastSubmittedAt: string | null;
}

export interface ResultsResponse {
  labs: Array<{ id: number; title: string; maxScore: number }>;
  rows: ResultRow[];
}

// ------------------------------------------------------------------ Адміністрування
export interface AdminUser extends User {
  submissions: number;
  labs: number;
}

export interface AdminStats {
  time: string;
  database: { ok: boolean; latencyMs: number | null; error?: string };
  docker: {
    ok: boolean;
    version: string | null;
    runningSandboxes: number;
    images: Array<{ language: string; image: string; present: boolean }>;
    error?: string;
  };
  queue: { running: number; waiting: number };
  counts: {
    usersByRole: Record<string, number>;
    labs: number;
    submissionsTotal: number;
    submissionsLast24h: number;
    submissionsByStatus: Record<string, number>;
    activeSessions: number;
  } | null;
  server: { uptimeSec: number; rssMb: number; loadAvg: number[]; node: string };
}
