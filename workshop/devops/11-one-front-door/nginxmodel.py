"""A small model of nginx: which location takes a request, and what the program behind it sees."""
import re


class NginxError(Exception):
    pass


BLOCKS = {'server', 'location', 'http', 'upstream', 'map', 'events', 'if', 'limit_except'}


def tokens(text):
    """(line, token, was it in quotes)"""
    line, i = 1, 0
    while i < len(text):
        c = text[i]
        if c == '\n':
            line += 1
            i += 1
        elif c.isspace():
            i += 1
        elif c == '#':
            i = text.find('\n', i) if '\n' in text[i:] else len(text)
        elif c in '{};':
            yield line, c, False
            i += 1
        elif c in '"\'':
            end = i + 1
            while end < len(text) and text[end] != c:
                end += 2 if text[end] == '\\' else 1
            if end >= len(text):
                raise NginxError(f'line {line}: a quote is opened here and never closed.')
            yield line, text[i + 1:end], True
            line += text.count('\n', i, end)
            i = end + 1
        else:
            m = re.compile(r'(?:\$\{\w+\}|\\.|\{(?=[\d,]+\})[\d,]+\}|[^\s;{}"\'])+').match(text, i)
            if not m:
                raise NginxError(f'line {line}: {c!r} is not expected here.')
            yield line, m[0], False
            i = m.end()


def parse(text):
    """A list of (line, name, arguments, children or None)."""
    stack, words = [[]], []
    opened = []
    for line, t, quoted in tokens(text):
        if quoted or t not in '{};':
            words.append((line, t))
        elif t == '}':
            if words:
                raise NginxError(f'line {words[0][0]}: "{" ".join(w for _, w in words)}" does not end with a semicolon.')
            if not opened:
                raise NginxError(f'line {line}: a }} too much.')
            children = stack.pop()
            start, *names = opened.pop()
            stack[-1].append((start, names[0], names[1:], children))
        else:
            if not words:
                raise NginxError(f'line {line}: {t} stands alone.')
            if len({n for n, _ in words}) > 1 and words[0][1] not in ('map', 'log_format', 'proxy_set_header') and any(w in KNOWN for _, w in words[1:]):
                raise NginxError(f'line {words[0][0]}: "{words[0][1]}" does not end with a semicolon.')
            if t == ';':
                stack[-1].append((words[0][0], words[0][1], [w for _, w in words[1:]], None))
            else:
                if words[0][1] not in BLOCKS and not (opened and opened[-1][1] == 'map'):
                    raise NginxError(f'line {words[0][0]}: "{words[0][1]}" is not a block. Is a semicolon missing before the {{?')
                opened.append((words[0][0], *[w for _, w in words]))
                stack.append([])
            words = []
    if opened:
        raise NginxError(f'the block "{opened[-1][1]}" of line {opened[-1][0]} is never closed.')
    if words:
        raise NginxError(f'line {words[0][0]}: the last line does not end with a semicolon.')
    return stack[0]


KNOWN = {'listen', 'server_name', 'ssl_certificate', 'ssl_certificate_key', 'ssl_protocols', 'ssl_ciphers', 'location', 'proxy_pass', 'proxy_set_header', 'proxy_http_version',
         'proxy_read_timeout', 'proxy_send_timeout', 'proxy_connect_timeout', 'proxy_buffering', 'proxy_request_buffering', 'proxy_redirect', 'proxy_next_upstream', 'client_max_body_size',
         'client_body_timeout', 'client_body_buffer_size', 'rewrite', 'return', 'set', 'root', 'index', 'try_files', 'map', 'upstream', 'server', 'http', 'events', 'keepalive', 'keepalive_timeout', 'access_log',
         'error_log', 'add_header', 'http2', 'gzip', 'gzip_types', 'expires', 'server_tokens', 'log_format', 'ssl_session_cache', 'ssl_session_timeout', 'zone', 'default_type', 'worker_connections',
         'limit_req', 'limit_req_zone', 'resolver', 'ssl_prefer_server_ciphers', 'proxy_hide_header', 'proxy_cache_bypass', 'proxy_buffers', 'proxy_buffer_size', 'if', 'internal', 'error_page', 'proxy_ssl_server_name', 'worker_processes', 'user', 'pid', 'include', 'least_conn'}
ONCE = {'proxy_pass', 'client_max_body_size', 'proxy_read_timeout', 'proxy_http_version'}


def names_ok(nodes, inside=''):
    for line, name, args, children in nodes:
        if inside in ('map', 'upstream'):
            continue
        if name == 'include':
            raise NginxError(f'line {line}: this check cannot open other files. Write the lines of {args[0] if args else "that file"} here.')
        if name not in KNOWN:
            raise NginxError(f'line {line}: unknown directive "{name}".')
        if name in ONCE and sum(n[1] == name for n in nodes) > 1:
            raise NginxError(f'line {line}: "{name}" directive is duplicate.')
        if children is not None:
            names_ok(children, name)


def size(text):
    m = re.fullmatch(r'(\d+)([kKmMgG]?)', text)
    if not m:
        raise NginxError(f'{text!r} is not a size. Write 25m for 25 megabytes.')
    return int(m[1]) * {'': 1, 'k': 2**10, 'm': 2**20, 'g': 2**30}[m[2].lower()]


def seconds(text):
    parts = re.findall(r'(\d+)(ms|[smhd]?)', text)
    if not parts or ''.join(a + b for a, b in parts) != text:
        raise NginxError(f'{text!r} is not a time. Write 60s, 10m or 1h.')
    return sum(int(n) * {'ms': 0.001, 's': 1, '': 1, 'm': 60, 'h': 3600, 'd': 86400}[u] for n, u in parts)


class Nginx:
    def __init__(self, text):
        top = parse(text)
        names_ok(top)
        inner = next((n[3] for n in top if n[1] == 'http'), None)
        self.http = inner if inner is not None else top
        self.maps = [(n[2], n[3]) for n in self.http if n[1] == 'map']
        self.upstreams = {n[2][0]: next((c[2][0] for c in n[3] if c[1] == 'server'), '') for n in self.http if n[1] == 'upstream' and n[2]}
        self.servers = [n[3] for n in self.http if n[1] == 'server' and n[3] is not None]

    def server(self, port, host):
        fits = [s for s in self.servers if any(n[1] == 'listen' and re.search(rf'(^|:){port}$', n[2][0]) for n in s)]
        named = [s for s in fits if any(n[1] == 'server_name' and host in n[2] for n in s)]
        return (named or fits or [None])[0]

    def location(self, server, path):
        """The rules of nginx: exact, longest prefix (^~ stops there), then the first regex, then the prefix."""
        best, regexes = None, []
        for line, name, args, children in server:
            if name != 'location':
                continue
            kind, pattern = (args[0], args[1]) if len(args) == 2 else ('', args[0]) if args else ('', '')
            if kind == '=' and path == pattern:
                return kind, pattern, children, line
            if kind in ('~', '~*'):
                regexes.append((kind, pattern, children, line))
            elif kind in ('', '^~') and path.startswith(pattern) and (best is None or len(pattern) > len(best[1])):
                best = kind, pattern, children, line
        if best and best[0] == '^~':
            return best
        for kind, pattern, children, line in regexes:
            try:
                if re.search(pattern, path, re.I if kind == '~*' else 0):
                    return kind, pattern, children, line
            except re.error as e:
                raise NginxError(f'line {line}: the pattern {pattern!r} is wrong: {e}.')
        return best

    def value(self, text, known):
        def one(m):
            name = (m[1] or m[2]).lower()
            if name in known:
                return known[name]
            for (source, target, *_), rules in self.maps:
                if target == '$' + name:
                    got, default = self.value(source, known), ''
                    for _, key, args, _ in rules:
                        if key == 'default':
                            default = args[0] if args else ''
                        elif key == got or (key.startswith('~') and re.search(key.lstrip('~*'), got)):
                            return self.value(args[0], known) if args else ''
                    return self.value(default, known)
            if name.startswith('http_'):
                return ''
            raise NginxError(f'unknown "{name}" variable.')
        return re.sub(r'\$(?:\{(\w+)\}|(\w+))', one, text)

    def ask(self, path, headers=None, body=0, port=443, host='letters.night-post.example', address='203.0.113.9'):
        """What happens to one request: dict(status) or dict(to, path, headers, wait, version, line)."""
        headers = {'Host': host, **(headers or {})}
        path, _, query = path.partition('?')
        server = self.server(port, host)
        if server is None:
            return dict(status=0, why=f'nobody listens on port {port}')
        sent = {k.lower(): v for k, v in headers.items()}
        before = sent.get('x-forwarded-for', '')
        known = {'http_' + k.replace('-', '_'): v for k, v in sent.items()} | {
            'host': host, 'server_name': host, 'scheme': 'https' if port == 443 else 'http', 'https': 'on' if port == 443 else '', 'remote_addr': address, 'server_port': str(port), 'uri': path, 'document_uri': path,
            'request_uri': path + ('?' + query if query else ''), 'args': query, 'query_string': query, 'is_args': '?' if query else '',
            'proxy_add_x_forwarded_for': (before + ', ' if before else '') + address, 'remote_port': '51234', 'request_id': 'a1b2c3', 'server_protocol': 'HTTP/1.1', 'request_method': 'POST' if body else 'GET'}
        for _ in range(10):  # `rewrite ... last` looks for a location again
            found = self.location(server, path)
            if not found:
                return dict(status=404, why=f'no location takes {path}')
            kind, pattern, children, line = found
            again, rewritten = False, False
            for _, name, args, _ in children:
                if name == 'set' and len(args) == 2:
                    known[args[0].lstrip('$')] = self.value(args[1], known)
                if name == 'return':
                    return dict(status=int(args[0]) if args[0].isdigit() else 302, why=f'the location {pattern} answers by itself: return {" ".join(args)}', to_url=self.value(args[-1], known))
                if name == 'rewrite' and len(args) >= 2 and (m := re.search(args[0], path)):
                    path = re.sub(r'\$(\d)', lambda d: m[int(d[1])] or '', args[1])
                    rewritten = True
                    again = args[2:] == ['last'] or not args[2:]
                    break
            if not again:
                break
        else:
            return dict(status=500, why='the rewrites go round in a circle')
        levels = [children, server, self.http]

        def nearest(name, default):
            return next((n[2][0] for level in levels for n in level if n[1] == name and n[2]), default)
        if body > size(nearest('client_max_body_size', '1m')) > 0:
            return dict(status=413, why=f'the body has {body // 2**20} MB, and {nearest("client_max_body_size", "1m")} is allowed')
        target = next((n[2][0] for n in children if n[1] == 'proxy_pass' and n[2]), None)
        if target is None:
            return dict(status=404, why=f'the location {pattern} has no proxy_pass')
        by_variable = '$' in target
        m = re.fullmatch(r'(https?)://([^/]+)(/.*)?', self.value(target, known))
        if not m:
            raise NginxError(f'line {line}: proxy_pass {target} needs http:// and an address.')
        if kind in ('~', '~*') and m[3] and not by_variable:
            raise NginxError(f'line {line}: "proxy_pass" cannot have a path in a location with a regular expression.')
        out = m[3] if by_variable and m[3] else m[3] + path[len(pattern):] if m[3] and not rewritten else path
        if query and '?' not in out:
            out += '?' + query
        address_of = self.upstreams.get(m[2], m[2]).replace('localhost', '127.0.0.1')
        lines = next((level_lines for level in levels if (level_lines := [n for n in level if n[1] == 'proxy_set_header'])), [])
        carried = {k: v for k, v in headers.items() if k.lower() not in ('host', 'connection', 'upgrade')} | {'Host': m[2], 'Connection': 'close'}
        for number, _, args, _ in lines:
            if len(args) != 2:
                raise NginxError(f'line {number}: proxy_set_header needs a name and one value. Put a value with spaces in quotes.')
            carried = {k: v for k, v in carried.items() if k.lower() != args[0].lower()}
            if (got := self.value(args[1], known)):
                carried[args[0]] = got
        return dict(status=200, to=address_of, path=out, headers={k.lower(): v for k, v in carried.items()}, wait=seconds(nearest('proxy_read_timeout', '60s')), version=nearest('proxy_http_version', ''),
                    line=line, own=any(n[1] == 'proxy_set_header' for n in children), outer=any(n[1] == 'proxy_set_header' for n in server))
