Everything in the file runs when somebody imports it. Put it into functions: one that adds up lines, and `main(argv=None)` that reads the arguments, prints and returns 0. The last two lines of the file then call `main` only when the file was started as a program.
---
`parser = argparse.ArgumentParser(prog='weighbook')`, then `add_argument('file')`, `add_argument('--over', type=int, default=0)` and `add_argument('--json', action='store_true')`. Read with `parser.parse_args(argv)`. For errors: `print('weighbook: ...', file=sys.stderr)` and `return 1`. Do the printing of the result last, when nothing can go wrong any more.
---
```python
def main(argv=None):
    args = ...
    try:
        with (contextlib.nullcontext(sys.stdin) if args.file == '-' else open(args.file, encoding='utf-8')) as lines:
            totals = add_up(lines)
    except (OSError, ValueError) as error:
        ...

if __name__ == '__main__':
    sys.exit(main())
```

And in `PYPROJECT`, `module:function` without `.py`:

```toml
requires-python = ">=3.12"

[project.scripts]
command = "module:function"
```
