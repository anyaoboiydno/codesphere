/** Початкові дані: користувачі трьох ролей, три лабораторні з тестами та кілька готових рішень */
import { PrismaClient } from '@prisma/client';
import type { Language, Role, TestStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// користувачі
const USERS: Array<{ email: string; name: string; password: string; role: Role }> = [
  { email: 'admin@codesphere.local', name: 'Адміністратор Системи', password: 'Admin123!', role: 'ADMIN' },
  { email: 'teacher@codesphere.local', name: 'Олена Коваленко', password: 'Teacher123!', role: 'TEACHER' },
  { email: 'student@codesphere.local', name: 'Іван Петренко', password: 'Student123!', role: 'STUDENT' },
  { email: 'student2@codesphere.local', name: 'Марія Шевченко', password: 'Student123!', role: 'STUDENT' },
  { email: 'student3@codesphere.local', name: 'Андрій Бондаренко', password: 'Student123!', role: 'STUDENT' },
];

// лабораторні та тест-кейси
interface SeedTest {
  title: string;
  input: string;
  expectedOutput: string;
  isPublic: boolean; // true — приклад для студента, false — прихований тест
  points: number;
}

interface SeedLab {
  title: string;
  description: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  deadlineDays: number; 
  tests: SeedTest[];
}

const LABS: SeedLab[] = [
  {
    title: 'ЛР №1. Цикли. Алгоритм Евкліда',
    description: [
      'Знайти найбільший спільний дільник (НСД) та найменше спільне кратне (НСК) двох чисел.',
      'НСД обчислити за алгоритмом Евкліда, НСК — через НСД: НСК(a, b) = a / НСД(a, b) * b.',
      '',
      'Вхідні дані: в одному рядку два цілих числа a і b (|a|, |b| ≤ 10^6).',
      'Вихідні дані: НСД і НСК через пробіл. Якщо a ≤ 0 або b ≤ 0, вивести ERROR.',
      '',
      'Приклад',
      'Вхід:  12 18',
      'Вихід: 6 36',
    ].join('\n'),
    timeLimitMs: 1000,
    memoryLimitMb: 128,
    deadlineDays: 30,
    tests: [
      { title: 'Приклад 1', input: '12 18\n', expectedOutput: '6 36\n', isPublic: true, points: 10 },
      { title: 'Приклад 2: взаємно прості', input: '17 5\n', expectedOutput: '1 85\n', isPublic: true, points: 10 },
      { title: 'Однакові числа', input: '100 100\n', expectedOutput: '100 100\n', isPublic: false, points: 10 },
      { title: 'Одне з чисел — 1', input: '1 1000000\n', expectedOutput: '1 1000000\n', isPublic: false, points: 10 },
      { title: 'Велике просте число', input: '999983 1000000\n', expectedOutput: '1 999983000000\n', isPublic: false, points: 20 },
      { title: 'НСД більший за 1', input: '462 1071\n', expectedOutput: '21 23562\n', isPublic: false, points: 20 },
      { title: 'Обробка помилок: a = 0', input: '0 5\n', expectedOutput: 'ERROR\n', isPublic: false, points: 10 },
      { title: 'Обробка помилок: від’ємне число', input: '-4 6\n', expectedOutput: 'ERROR\n', isPublic: false, points: 10 },
    ],
  },
  {
    title: 'ЛР №2. Рядки. Паліндроми',
    description: [
      'Дано рядок. Визначити, чи є він паліндромом, тобто чи однаково читається зліва направо і справа наліво.',
      'Регістр літер і пробіли не враховувати.',
      '',
      'Вхідні дані: один рядок з латинських літер і пробілів, не довший за 1000 символів.',
      'Вихідні дані: YES, якщо рядок є паліндромом, інакше NO.',
      '',
      'Приклад',
      'Вхід:  level',
      'Вихід: YES',
    ].join('\n'),
    timeLimitMs: 1000,
    memoryLimitMb: 128,
    deadlineDays: 45,
    tests: [
      { title: 'Приклад 1', input: 'level\n', expectedOutput: 'YES\n', isPublic: true, points: 10 },
      { title: 'Приклад 2', input: 'Hello\n', expectedOutput: 'NO\n', isPublic: true, points: 10 },
      { title: 'Фраза з пробілами', input: 'A man a plan a canal Panama\n', expectedOutput: 'YES\n', isPublic: false, points: 20 },
      { title: 'Різний регістр', input: 'Never odd or even\n', expectedOutput: 'YES\n', isPublic: false, points: 20 },
      { title: 'Майже паліндром', input: 'abca\n', expectedOutput: 'NO\n', isPublic: false, points: 20 },
      { title: 'Пробіл усередині', input: 'Race car\n', expectedOutput: 'YES\n', isPublic: false, points: 20 },
    ],
  },
  {
    title: 'ЛР №3. Одновимірні масиви',
    description: [
      'Дано масив з n цілих чисел. Відсортувати його за зростанням, знайти мінімальний і максимальний елементи та середнє арифметичне.',
      '',
      'Вхідні дані: в першому рядку n, у другому n цілих чисел через пробіл.',
      'Вихідні дані: в першому рядку масив після сортування, у другому — мінімум, максимум і середнє арифметичне (2 знаки після коми) через пробіл.',
      'Якщо n ≤ 0, вивести ERROR.',
      '',
      'Приклад',
      'Вхід:',
      '5',
      '3 1 4 1 5',
      'Вихід:',
      '1 1 3 4 5',
      '1 5 2.80',
    ].join('\n'),
    timeLimitMs: 2000,
    memoryLimitMb: 128,
    deadlineDays: 60,
    tests: [
      { title: 'Приклад 1', input: '5\n3 1 4 1 5\n', expectedOutput: '1 1 3 4 5\n1 5 2.80\n', isPublic: true, points: 10 },
      { title: 'Один елемент', input: '1\n7\n', expectedOutput: '7\n7 7 7.00\n', isPublic: true, points: 10 },
      { title: 'Від’ємні числа', input: '3\n-1 -2 -3\n', expectedOutput: '-3 -2 -1\n-3 -1 -2.00\n', isPublic: false, points: 15 },
      { title: 'Чотири елементи', input: '4\n10 20 30 40\n', expectedOutput: '10 20 30 40\n10 40 25.00\n', isPublic: false, points: 15 },
      { title: 'Спадна послідовність', input: '8\n9 8 7 6 5 4 3 2\n', expectedOutput: '2 3 4 5 6 7 8 9\n2 9 5.50\n', isPublic: false, points: 15 },
      { title: 'Округлення середнього', input: '3\n1 2 2\n', expectedOutput: '1 2 2\n1 2 1.67\n', isPublic: false, points: 15 },
      { title: 'Обробка помилок: n = 0', input: '0\n', expectedOutput: 'ERROR\n', isPublic: false, points: 20 },
    ],
  },
];

// готові рішення студентів (демо-дані)

const BASE_MEMORY_KB: Record<Language, number> = { JAVASCRIPT: 42_000, PYTHON: 9_500, CPP: 3_400 };

interface LabRecord {
  id: number;
  timeLimitMs: number;
  testCases: Array<{ id: number; points: number }>;
}

async function addSubmission(params: {
  userId: number;
  lab: LabRecord;
  language: Language;
  code: string;
  outcomes: TestStatus[];
  minutesAgo: number;
  compileLog?: string;
}): Promise<void> {
  const { userId, lab, language, code, outcomes, minutesAgo, compileLog } = params;
  const createdAt = new Date(Date.now() - minutesAgo * 60_000);
  const maxScore = lab.testCases.reduce((sum, test) => sum + test.points, 0);
  const compileFailed = outcomes.length > 0 && outcomes.every((status) => status === 'COMPILATION_ERROR');

  const results = lab.testCases.map((test, index) => {
    const status: TestStatus = outcomes[index] ?? 'PASSED';
    return {
      testCaseId: test.id,
      status,
      timeMs: status === 'COMPILATION_ERROR' ? 0 : status === 'TIME_LIMIT_EXCEEDED' ? lab.timeLimitMs : 8 + ((index * 13) % 35),
      memoryKb: status === 'COMPILATION_ERROR' ? 0 : BASE_MEMORY_KB[language] + index * 96,
      points: status === 'PASSED' ? test.points : 0,
    };
  });
  const score = results.reduce((sum, result) => sum + result.points, 0);

  await prisma.submission.create({
    data: {
      userId,
      labId: lab.id,
      language,
      code,
      status: compileFailed ? 'COMPILATION_ERROR' : 'COMPLETED',
      score,
      maxScore,
      compileLog: compileFailed ? compileLog ?? 'Помилка компіляції' : null,
      createdAt,
      finishedAt: new Date(createdAt.getTime() + 4_000),
      results: { create: results },
    },
  });
}

const GCD_PY = [
  'a, b = map(int, input().split())',
  'if a <= 0 or b <= 0:',
  '    print("ERROR")',
  'else:',
  '    x, y = a, b',
  '    while y:',
  '        x, y = y, x % y',
  '    print(x, a // x * b)',
  '',
].join('\n');

const GCD_PY_NO_CHECK = [
  'a, b = map(int, input().split())',
  'x, y = a, b',
  'while y:',
  '    x, y = y, x % y',
  'print(x, a // x * b)',
  '',
].join('\n');

const GCD_CPP = [
  '#include <iostream>',
  'using namespace std;',
  '',
  'long long nsd(long long a, long long b) {',
  '    while (b) {',
  '        long long t = a % b;',
  '        a = b;',
  '        b = t;',
  '    }',
  '    return a;',
  '}',
  '',
  'int main() {',
  '    long long a, b;',
  '    cin >> a >> b;',
  '    if (a <= 0 || b <= 0) {',
  '        cout << "ERROR" << endl;',
  '        return 0;',
  '    }',
  '    long long g = nsd(a, b);',
  '    cout << g << " " << a / g * b << endl;',
  '    return 0;',
  '}',
  '',
].join('\n');

const GCD_CPP_BROKEN = [
  '#include <iostream>',
  'using namespace std;',
  '',
  'int main() {',
  '    long long a, b;',
  '    cin >> a >> b;',
  '    cout << a << " " << b << endl',
  '    return 0;',
  '}',
  '',
].join('\n');

const PALINDROME_JS = [
  "const s = require('fs').readFileSync(0, 'utf8').trim().toLowerCase().replace(/ /g, '');",
  "console.log(s === s.split('').reverse().join('') ? 'YES' : 'NO');",
  '',
].join('\n');

const STATS_CPP = [
  '#include <algorithm>',
  '#include <cstdio>',
  '#include <vector>',
  '',
  'int main() {',
  '    int n;',
  '    if (scanf("%d", &n) != 1 || n <= 0) {',
  '        printf("ERROR\\n");',
  '        return 0;',
  '    }',
  '    std::vector<long long> v(n);',
  '    for (auto &x : v) scanf("%lld", &x);',
  '    for (int i = 0; i < n; i++)',
  '        for (int j = 0; j + 1 < n - i; j++)',
  '            if (v[j] > v[j + 1]) std::swap(v[j], v[j + 1]);',
  '    double sum = 0;',
  '    for (int i = 0; i < n; i++) {',
  "        printf(\"%lld%c\", v[i], i + 1 < n ? ' ' : '\\n');",
  '        sum += v[i];',
  '    }',
  '    printf("%lld %lld %.2f\\n", v[0], v[n - 1], sum / n);',
  '    return 0;',
  '}',
  '',
].join('\n');

async function main(): Promise<void> {
  console.log('[seed] Початок...');

  const accounts = new Map<string, { id: number }>();
  for (const user of USERS) {
    const passwordHash = await bcrypt.hash(user.password, 10);
    // update: {} — наявних користувачів не чіпаємо (пароль, роль і блокування лишаються)
    const row = await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: { email: user.email, name: user.name, role: user.role, passwordHash },
    });
    accounts.set(user.email, row);
  }
  const teacher = accounts.get('teacher@codesphere.local')!;

  if ((await prisma.lab.count()) === 0) {
    for (const lab of LABS) {
      await prisma.lab.create({
        data: {
          title: lab.title,
          description: lab.description,
          deadline: new Date(Date.now() + lab.deadlineDays * 24 * 60 * 60 * 1000),
          timeLimitMs: lab.timeLimitMs,
          memoryLimitMb: lab.memoryLimitMb,
          languages: ['JAVASCRIPT', 'PYTHON', 'CPP'],
          published: true,
          authorId: teacher.id,
          testCases: { create: lab.tests.map((test, index) => ({ ...test, position: index })) },
        },
      });
    }
    console.log(`[seed] Лабораторних створено: ${LABS.length}`);
  }

  if ((await prisma.submission.count()) === 0) {
    const labs = await prisma.lab.findMany({
      orderBy: { id: 'asc' },
      include: { testCases: { orderBy: [{ position: 'asc' }, { id: 'asc' }] } },
    });
    const [gcdLab, palindromeLab, arrayLab] = labs;
    const ivan = accounts.get('student@codesphere.local')!;
    const maria = accounts.get('student2@codesphere.local')!;
    const andrii = accounts.get('student3@codesphere.local')!;

    if (gcdLab && palindromeLab && arrayLab) {
      await addSubmission({ userId: ivan.id, lab: gcdLab, language: 'PYTHON', code: GCD_PY, outcomes: [], minutesAgo: 4_000 });
      await addSubmission({
        userId: ivan.id,
        lab: palindromeLab,
        language: 'JAVASCRIPT',
        code: PALINDROME_JS,
        outcomes: ['PASSED', 'PASSED', 'PASSED', 'PASSED', 'WRONG_ANSWER', 'PASSED'],
        minutesAgo: 1_500,
      });
      await addSubmission({
        userId: maria.id,
        lab: gcdLab,
        language: 'PYTHON',
        code: GCD_PY_NO_CHECK,
        outcomes: ['PASSED', 'PASSED', 'PASSED', 'PASSED', 'PASSED', 'PASSED', 'WRONG_ANSWER', 'WRONG_ANSWER'],
        minutesAgo: 3_000,
      });
      await addSubmission({ userId: maria.id, lab: gcdLab, language: 'PYTHON', code: GCD_PY, outcomes: [], minutesAgo: 2_900 });
      await addSubmission({
        userId: maria.id,
        lab: arrayLab,
        language: 'CPP',
        code: STATS_CPP,
        outcomes: ['PASSED', 'PASSED', 'PASSED', 'PASSED', 'TIME_LIMIT_EXCEEDED', 'PASSED', 'PASSED'],
        minutesAgo: 800,
      });
      await addSubmission({
        userId: andrii.id,
        lab: gcdLab,
        language: 'CPP',
        code: GCD_CPP_BROKEN,
        outcomes: gcdLab.testCases.map((): TestStatus => 'COMPILATION_ERROR'),
        compileLog: "main.cpp: In function 'int main()':\nmain.cpp:7:34: error: expected ';' before 'return'",
        minutesAgo: 200,
      });
      await addSubmission({ userId: andrii.id, lab: gcdLab, language: 'CPP', code: GCD_CPP, outcomes: [], minutesAgo: 150 });
      console.log('[seed] Додано демо-рішення студентів');
    }
  }

  console.log('[seed] Готово. Тестові акаунти:');
  for (const user of USERS) console.log(`        ${user.role.padEnd(8)} ${user.email}  /  ${user.password}`);
}

main()
  .catch((error: unknown) => {
    console.error('[seed] Помилка:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
