// ЛР №1 (JavaScript): НСД за алгоритмом Евкліда та НСК. Очікується 100/100
const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number);

if (a <= 0 || b <= 0) {
  console.log('ERROR');
} else {
  let x = a;
  let y = b;
  while (y) [x, y] = [y, x % y];
  console.log(x, (a / x) * b);
}
