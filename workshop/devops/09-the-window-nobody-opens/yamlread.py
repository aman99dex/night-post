"""A small YAML reader for the checks of this workshop. Python has none in its standard library.

It reads what people write by hand: block and flow style, quotes, | and >, comments, anchors,
merge keys and several documents. It does not read tags (!!str) or keys that start with "? ".
true, false, null and numbers become Python values, everything else is text (so `on` stays 'on').
"""
import re
import sys
import textwrap


class YamlError(Exception):
    pass


ESCAPES = {'n': '\n', 't': '\t', 'r': '\r', '0': '\0', 'e': '\x1b', 'a': '\a', 'b': '\b', 'v': '\v', 'f': '\f', ' ': ' ', '"': '"', '/': '/', '\\': '\\', 'N': '\x85', '_': '\xa0'}
KEY = re.compile(r':(?=\s|$)')
COMMENT = re.compile(r'(?:^|\s)#')


def value_of(text):
    """What a plain scalar without quotes means."""
    if text in ('', '~', 'null', 'Null', 'NULL'):
        return None
    if text in ('true', 'True', 'TRUE'):
        return True
    if text in ('false', 'False', 'FALSE'):
        return False
    if re.fullmatch(r'[-+]?(0|[1-9]\d*)', text):
        return int(text)
    if re.fullmatch(r'0o?[0-7]+', text):
        return int(text.replace('o', ''), 8)
    if re.fullmatch(r'0x[0-9a-fA-F]+', text):
        return int(text, 16)
    if re.fullmatch(r'[-+]?(\.\d+|\d+(\.\d*)?)([eE][-+]?\d+)?', text):
        return float(text)
    return text


def fold(lines):
    """Join the lines of a folded text: one line break is a space, an empty line is a line break."""
    out, gap = lines[0], 0
    for line in lines[1:]:
        if line == '':
            gap += 1
        else:
            out += ('\n' * gap if gap else ' ') + line
            gap = 0
    return out + '\n' * gap


class Document:
    def __init__(self, lines, first):
        self.lines, self.first, self.i, self.anchors = lines, first, 0, {}

    def fail(self, why, i=None):
        raise YamlError(f'line {self.first + (self.i if i is None else i)}: {why}')

    def peek(self):
        """Indent and text of the next line that says something, or (-1, '') at the end."""
        while self.i < len(self.lines):
            line = self.lines[self.i]
            text = line.lstrip(' ')
            if text.strip() and not text.lstrip().startswith('#'):
                if text[0] == '\t':
                    self.fail('a tab is used for indentation. YAML allows only spaces there.')
                return len(line) - len(text), text.rstrip()
            self.i += 1
        return -1, ''

    def document(self):
        indent, _ = self.peek()
        got = self.node(0) if indent >= 0 else None
        indent, text = self.peek()
        if indent >= 0:
            self.fail(f'{text!r} does not fit here. Look at the indentation of this line and the lines above it.')
        return got

    def node(self, least):
        indent, text = self.peek()
        if indent < least:
            return None
        if text == '-' or text.startswith(('- ', '-\t')):
            return self.sequence(indent)
        if self.key(text):
            return self.mapping(indent)
        return self.value(indent, least - 1)

    def key(self, text):
        """(key, where the rest starts) when this line starts with `key:`, else None."""
        if text.startswith('? '):
            self.fail('keys that start with "? " are not read here.')
        if text[0] in '"\'':
            end = self.quoted(text, 0, probe=True)
            m = end and re.compile(r'\s*:(?=\s|$)').match(text, end[1])
            return (end[0], m.end()) if m else None
        if text[0] in '[{|>*&!#%@`' and not text.startswith('&'):
            return None
        m, c = KEY.search(text), COMMENT.search(text)
        if not m or (c and c.start() < m.start()):
            return None
        if text[0] == '&' and ' ' not in text[:m.start()]:
            return None
        return value_of(text[:m.start()].rstrip()), m.end()

    def sequence(self, indent):
        out = []
        while True:
            at, text = self.peek()
            if at != indent or not (text == '-' or text.startswith(('- ', '-\t'))):
                if at > indent:
                    self.fail(f'{text!r} is indented too far.')
                return out
            rest = text[1:].lstrip()
            if not rest or rest.startswith('#'):
                self.i += 1
                out.append(self.node(indent + 1))
                continue
            col = indent + len(text) - len(rest)
            if rest.startswith('- ') or rest == '-' or self.key(rest):
                self.lines[self.i] = ' ' * col + rest  # the item is a block of its own, as if the dash were a space
                out.append(self.node(col))
            else:
                out.append(self.value(col, indent))

    def mapping(self, indent):
        out, merged, seen = {}, [], {}
        while True:
            at, text = self.peek()
            if at < indent:
                break
            if at > indent:
                self.fail(f'{text!r} is indented too far.')
            if text == '-' or text.startswith('- '):
                break
            found = self.key(text)
            if not found:
                self.fail(f'{text!r} should be `key: value`. Is a colon or the space after it missing?')
            key, col = found
            if key in seen:
                self.fail(f'the key {key!r} is here twice. It was already in line {self.first + seen[key]}.')
            seen[key] = self.i
            got = self.value(indent + col, indent, in_map=True)
            if key == '<<':
                merged += got if isinstance(got, list) else [got]
            else:
                out[key] = got
        for m in merged:
            if not isinstance(m, dict):
                self.fail('`<<` needs an alias of a mapping, like `<<: *name`.')
            for k, v in m.items():
                out.setdefault(k, v)
        return out

    def value(self, col, parent, in_map=False):
        """The value that starts in this line at this column. `parent` is the indent of its owner."""
        line = self.lines[self.i]
        text = line[col:].strip()
        col = len(line) - len(line[col:].lstrip())
        if not text or text.startswith('#'):
            self.i += 1
            at, nxt = self.peek()
            if in_map and at == parent and (nxt == '-' or nxt.startswith('- ')):
                return self.sequence(at)
            return self.node(parent + 1)
        c = text[0]
        if c == '&':
            m = re.match(r'&([^\s,\[\]{}]+)\s*', text)
            self.anchors[m[1]] = None
            got = self.value(col + m.end(), parent, in_map)
            self.anchors[m[1]] = got
            return got
        if c == '*':
            m = re.fullmatch(r'\*([^\s,\[\]{}]+)(\s+#.*)?', text)
            if not m or m[1] not in self.anchors:
                self.fail(f'there is no anchor for {text}.')
            self.i += 1
            return self.anchors[m[1]]
        if c == '!':
            self.fail('tags like !!str are not read here. Use quotes for text.')
        if c in '|>':
            return self.block(text, parent)
        if c in '"\'[{':
            src = '\n'.join(self.lines[self.i:])
            got, end = self.quoted(src, col) if c in '"\'' else self.flow(src, col)
            rest = src[end:].split('\n', 1)[0]
            line_no = self.i + src.count('\n', 0, end)
            if rest.strip() and not re.match(r'\s+#', rest):
                self.fail(f'{rest.strip()!r} follows after the end of the value.', line_no)
            self.i = line_no + 1
            return got
        if c in '@`%':
            self.fail(f'a value may not start with {c}. Put it in quotes.')
        return self.plain(text, parent)

    def plain(self, text, parent):
        def bare(s):
            m = COMMENT.search(s)
            return (s[:m.start()].rstrip(), True) if m else (s, False)
        first = self.i
        part, ended = bare(text)
        if KEY.search(part):
            self.fail(f'{part!r} has a second ": " in one line. Start a new line, or put the text in quotes.')
        parts = [part]
        self.i += 1
        while not ended and self.i < len(self.lines):
            line = self.lines[self.i]
            text = line.strip()
            if text and len(line) - len(line.lstrip(' ')) <= parent:
                break
            if text.startswith('#'):
                break
            part, ended = bare(text)
            if KEY.search(part):
                self.fail(f'{part!r} is read as a part of the value in line {self.first + first}. Is a space after a colon missing there, or is this line indented too far?')
            parts.append(part)
            self.i += 1
        while len(parts) > 1 and not parts[-1]:
            parts.pop()
        return fold(parts) if len(parts) > 1 else value_of(parts[0])

    def block(self, text, parent):
        m = re.fullmatch(r'([|>])([-+]?)([1-9]?)([-+]?)(\s+#.*)?', text)
        if not m:
            self.fail(f'{text!r}: the text of a | or > block starts in the next line.')
        chomp, indent = m[2] or m[4], parent + int(m[3]) if m[3] else None
        if m[3] and parent < 0:
            indent = int(m[3])
        out = []
        self.i += 1
        while self.i < len(self.lines):
            line = self.lines[self.i]
            here = len(line) - len(line.lstrip(' '))
            if line.strip(' '):
                if indent is None:
                    if here <= parent:
                        break
                    indent = here
                if here < indent:
                    break
            out.append(line[indent:] if indent is not None else '')
            self.i += 1
        body = '\n'.join(out)
        tail = len(body) - len(body.rstrip('\n'))
        kept = body.rstrip('\n')
        if m[1] == '>':
            lines, done = kept.split('\n'), ''
            for n, line in enumerate(lines):
                if n == 0:
                    done = line
                    continue
                before = lines[n - 1]
                loose = line[:1] in (' ', '\t') or before[:1] in (' ', '\t')
                if line == '':
                    done += '\n'
                elif before == '':
                    k = n - 1
                    while k > 0 and lines[k] == '':
                        k -= 1
                    done += ('\n' if line[0] in ' \t' or lines[k][:1] in (' ', '\t') else '') + line
                else:
                    done += ('\n' if loose else ' ') + line
            kept = done
        if chomp == '-' or not kept and chomp != '+':
            return kept
        return kept + '\n' * (tail + 1 if chomp == '+' else 1)

    def quoted(self, src, at, probe=False):
        """Reads "..." or '...'. Returns the text and the place after it."""
        q, i, out = src[at], at + 1, ''
        while i < len(src):
            c = src[i]
            if c == q:
                if q == "'" and src[i + 1:i + 2] == "'":
                    out += "'"
                    i += 2
                    continue
                return out, i + 1
            if c == '\\' and q == '"':
                n = src[i + 1:i + 2]
                size = {'x': 2, 'u': 4, 'U': 8}.get(n)
                if size:
                    out += chr(int(src[i + 2:i + 2 + size], 16))
                    i += 2 + size
                elif n == '\n':
                    i = i + 2 + len(src[i + 2:]) - len(src[i + 2:].lstrip(' \t'))
                elif n in ESCAPES:
                    out += ESCAPES[n]
                    i += 2
                else:
                    self.fail(f'"\\{n}" means nothing between double quotes. Use single quotes, or write \\\\.')
                continue
            if c == '\n':
                m = re.compile(r'[ \t]*(?:\n[ \t]*)+').match(src, i)
                breaks = m[0].count('\n')
                out = out.rstrip(' \t') + ('\n' * (breaks - 1) or ' ')
                i = m.end()
                continue
            out += c
            i += 1
        if probe:
            return None
        self.fail(f'a quote {q} is opened here and never closed.')

    def flow(self, src, at):
        """Reads [a, b] or {a: 1, b: 2}. Returns the value and the place after it."""
        base = self.i
        blank = re.compile(r'(?:\s+#[^\n]*|\s+|(?<=[,\[{])#[^\n]*)*')

        def bad(why, i):
            self.fail(why, base + src.count('\n', 0, min(i, len(src))))

        def item(i):
            """One value. Returns the value and the place after it."""
            i = blank.match(src, i).end()
            if i >= len(src):
                bad(f'{src[at]} is opened here and never closed.', at)
            c = src[i]
            if c in '[{':
                got, i = node(i)
                return got, i
            if c in '"\'':
                return self.quoted(src, i)
            m = re.compile(r'(?:[^,\[\]{}:#\n]|:(?![\s,\[\]{}])|(?<!\s)#|\n(?=\s*[^\s,\[\]{}#]))*').match(src, i)
            word = fold([w.strip() for w in m[0].strip().split('\n')])
            if word.startswith('*'):
                if word[1:] not in self.anchors:
                    bad(f'there is no anchor for {word}.', i)
                return self.anchors[word[1:]], m.end()
            if word.startswith(('&', '!')):
                bad(f'{word!r}: anchors and tags inside {src[at]} are not read here.', i)
            return value_of(word), m.end()

        def node(i):
            opened, close = src[i], {'[': ']', '{': '}'}[src[i]]
            out = [] if opened == '[' else {}
            start, i = i, i + 1
            while True:
                i = blank.match(src, i).end()
                if i >= len(src):
                    bad(f'{opened} is opened here and never closed.', start)
                if src[i] == close:
                    return out, i + 1
                if src[i] in ',]}':
                    bad(f'{src[i]!r} is not expected here.', i)
                got, j = item(i)
                if opened == '{' and isinstance(got, (dict, list)):
                    bad('a { inside a { needs a key first. Is this a template like {{ this }}? Put the whole value in quotes.', i)
                k = blank.match(src, j).end()
                if src[k:k + 1] == ':':
                    val, j = None, k + 1
                    k = blank.match(src, j).end()
                    if src[k:k + 1] not in (',', close):
                        val, j = item(j)
                        k = blank.match(src, j).end()
                    if opened == '[':
                        out.append({got: val})
                    elif got in out:
                        bad(f'the key {got!r} is here twice.', i)
                    elif got == '<<':
                        for a, b in (val or {}).items():
                            out.setdefault(a, b)
                    else:
                        out[got] = val
                elif opened == '[':
                    out.append(got)
                else:
                    out[got] = None
                i = k
                if src[i:i + 1] == ',':
                    i += 1
                elif src[i:i + 1] != close:
                    bad(f'expected a comma or {close} here.', i)
        return node(at)


def load_all(text):
    """All documents of a text, without the empty ones."""
    docs, lines, first = [], [], 1
    text = text.lstrip('\ufeff').replace('\r\n', '\n')

    def close():
        got = Document(lines, first).document()
        if got is not None:
            docs.append(got)
    for n, line in enumerate(text.split('\n'), 1):
        if re.match(r'(---|\.\.\.)(\s|$)', line):
            close()
            lines, first = [], n
            line = '   ' + line[3:] if line.startswith('---') else ''
        elif line.startswith('%'):
            line = ''
        lines.append(line)
    close()
    return docs


def load(text):
    docs = load_all(text)
    if len(docs) > 1:
        raise YamlError('there is a second document (---) in this file. One is expected.')
    return docs[0] if docs else None


def dig(node, *path):
    """dig(doc, 'spec', 'ports', 0): the value at that place, or None when a part of the way is missing."""
    for step in path:
        if isinstance(node, dict):
            node = node.get(step)
        elif isinstance(node, list) and isinstance(step, int) and step < len(node):
            node = node[step]
        else:
            return None
    return node


def items(node):
    """The list at this place without surprises: only a real list counts."""
    return node if isinstance(node, list) else []


def table(node):
    return node if isinstance(node, dict) else {}


def wrap(text, width=110):
    """Break long lines, and keep the indentation of each."""
    out = []
    for line in text.split('\n'):
        indent = re.match(r'\s*(- )?', line)[0]
        out += textwrap.wrap(line, width, subsequent_indent=' ' * len(indent), break_long_words=False, break_on_hyphens=False) or ['']
    return '\n'.join(out)


def run(check, file):
    """Call check(text of the file). It returns a list of plain lines. No lines means it passes."""
    with open(file, encoding='utf-8') as f:
        text = f.read()
    try:
        wrong = check(text)
    except YamlError as e:
        wrong = [f'{file}, {e}', 'So nothing can be read from it yet.']
    except (TypeError, ValueError, AttributeError, KeyError, IndexError) as e:
        wrong = [f'Something in {file} has another shape than expected, and the check cannot follow it: {e}', 'Look for a list where one value belongs, or text where a list belongs.']
    print(wrap('\n'.join(wrong)))
    sys.exit(1 if wrong else 0)
