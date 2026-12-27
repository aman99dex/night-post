from pathlib import Path

from kit import complaints, runs, shapes, stop

root = shapes(forbid=('any', 'as', '!', '@ts'), need=True)
runs()

# Next month there is a new kind of slip. Does the compiler find the place that does not know it?
slips = Path('slips.ts').read_text('utf-8')
Path('slips.ts').write_text(slips.rstrip().rstrip(';') + "\n  | { kind: 'towed'; ship: string; by: string };\n", 'utf-8')
if not any(file == 'task.ts' for file, *_ in complaints(root)):
    stop('Today everything is right. But next month the harbour master adds a new kind of slip, "towed".',
         'We tried it: the compiler finds no problem in task.ts, and the new slips fall through your code.',
         'Let the compiler prove that every kind has its own place. A branch for "everything else" hides the new one.')
print('Each berth says one thing. And when a new kind of slip comes, the compiler will point at the line that has to learn it.')
