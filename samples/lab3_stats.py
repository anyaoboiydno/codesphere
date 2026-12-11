# Коректне рішення ЛР №3 (Python)
import sys

data = sys.stdin.read().split()
n = int(data[0])
if n <= 0:
    print("ERROR")
else:
    nums = sorted(map(int, data[1:1 + n]))
    print(*nums)
    print(nums[0], nums[-1], f"{sum(nums) / n:.2f}")
