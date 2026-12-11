# Демонстрація статусу Memory Limit Exceeded: нескінченне виділення пам’яті по 50 МБ
chunks = []
while True:
    chunks.append(bytearray(50 * 1024 * 1024))
