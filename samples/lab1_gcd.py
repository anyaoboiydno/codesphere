# ЛР №1 (Python): НСД за алгоритмом Евкліда та НСК. Очікується 100/100
a, b = map(int, input().split())
if a <= 0 or b <= 0:
    print("ERROR")
else:
    x, y = a, b
    while y:
        x, y = y, x % y
    print(x, a // x * b)
