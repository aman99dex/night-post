# Write a sign once, with a count.
from itertools import groupby

def runs(text):
    pairs = []
    for sign, group in groupby(text):
        n = len(list(group))
        while n > 0:
            pairs.append((sign, min(n, 64)))
            n -= 64
    return pairs

def press_runs(text):
    return ''.join(f'{ord(sign):08b}{n - 1:06b}' for sign, n in runs(text))

def unpress_runs(marks):
    text = ''
    for i in range(0, len(marks), 14):
        text += chr(int(marks[i:i + 8], 2)) * (int(marks[i + 8:i + 14], 2) + 1)
    return text

press = press_runs
unpress = unpress_runs
