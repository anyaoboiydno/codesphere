/** Стартовий код у редакторі (з’являється, коли для мови ще немає збереженої чернетки). */
import type { Language } from './types';

export const STARTER_CODE: Record<Language, string> = {
  JAVASCRIPT: `// Читаємо весь вхідний потік (stdin)
const input = require('fs').readFileSync(0, 'utf8').trim();

// Ваш розв’язок тут. Результат виводьте через console.log
console.log(input);
`,
  PYTHON: `import sys

# Читаємо весь вхідний потік (stdin)
data = sys.stdin.read().strip()

# Ваш розв’язок тут. Результат виводьте через print
print(data)
`,
  CPP: `#include <iostream>
#include <string>

using namespace std;

int main() {
    // Читайте дані з cin, результат виводьте в cout
    return 0;
}
`,
};
