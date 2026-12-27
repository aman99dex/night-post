import argparse
import contextlib
import json
import sys

PYPROJECT = '''
[build-system]
requires = ["setuptools>=77"]
build-backend = "setuptools.build_meta"

[project]
name = "weighbook"
version = "1.0.0"
description = "Adds up the grams per town"
requires-python = ">=3.12"

[project.scripts]
weighbook = "weighbook:main"
'''


def add_up(lines):
    totals = {}
    for number, line in enumerate(lines, 1):
        if not line.strip():
            continue
        try:
            town, grams = line.split(',')
            totals[town] = totals.get(town, 0) + int(grams)
        except ValueError:
            raise ValueError(f'line {number} is not town,grams: {line.strip()!r}') from None
    return totals


def main(argv=None):
    parser = argparse.ArgumentParser(prog='weighbook', description='Adds up the grams per town.')
    parser.add_argument('file', help='a file with lines town,grams, or - for standard input')
    parser.add_argument('--over', type=int, default=0, metavar='GRAMS', help='only towns with more than this')
    parser.add_argument('--json', action='store_true', help='print one JSON object')
    args = parser.parse_args(argv)

    try:
        with contextlib.nullcontext(sys.stdin) if args.file == '-' else open(args.file, encoding='utf-8') as lines:
            totals = add_up(lines)
    except (OSError, ValueError) as error:
        print(f'weighbook: {error}', file=sys.stderr)
        return 1

    shown = {town: totals[town] for town in sorted(totals) if totals[town] > args.over}
    if args.json:
        print(json.dumps(shown))
    else:
        for town, grams in shown.items():
            print(town, grams, sep='\t')
    return len(shown)


if __name__ == '__main__':
    sys.exit(main())
