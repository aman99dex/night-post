import sys

PYPROJECT = '''
[build-system]
requires = ["setuptools>=77"]
build-backend = "setuptools.build_meta"

[project]
name = "weighbook"
version = "1.0.0"
description = "Adds up the grams per town"
'''

totals = {}
for line in open(sys.argv[1]):
    town, grams = line.split(',')
    totals[town] = totals.get(town, 0) + int(grams)
for town in sorted(totals):
    print(town, totals[town], sep='\t')
