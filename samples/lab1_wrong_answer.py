# Wrong Answer: НСК порахований як a * b, це правильно лише для взаємно простих чисел.
# Очікується часткова оцінка (60/100)
a, b = map(int, input().split())
if a <= 0 or b <= 0:
    print("ERROR")
else:
    x, y = a, b
    while y:
        x, y = y, x % y
    print(x, a * b)
