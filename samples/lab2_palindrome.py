# Коректне рішення ЛР №2 (Python)
s = input().lower().replace(" ", "")
print("YES" if s == s[::-1] else "NO")
