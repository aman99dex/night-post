/** The part of Markdown that the workshop's texts use. Everything is escaped first. test/api.test.ts reads all of them through it. */
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function inline(s: string): string {
  // Code is taken out first and put back last, because bold text may hold some.
  const code: string[] = [], keep = (_: string, two = '', one = '') => `\0${code.push(`<code>${esc(two.trim() || one)}</code>`) - 1}\0`;
  return marks(s.replace(/``(.+?)``|`([^`]+)`/g, keep)).replace(/\0(\d+)\0/g, (_, i) => code[+i]);
}
const marks = (s: string) => esc(s).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,])/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s.,;:!?)]|$)/g, '$1<i>$2</i>');
export function md(text: string): string {
  const L = text.replaceAll('\r', '').split('\n'), out: string[] = [];
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim().replaceAll('\\|', '|')));
  for (let i = 0; i < L.length;) {
    const l = L[i]; let m: RegExpExecArray | null;
    if (!l.trim()) i++;
    else if ((m = /^(\s*)```/.exec(l))) { const code: string[] = [], pad = m[1].length; for (i++; i < L.length && !/^\s*```\s*$/.test(L[i]); i++) code.push(L[i].slice(Math.min(pad, L[i].search(/\S|$/)))); i++; out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`) }
    else if ((m = /^(#+) (.*)/.exec(l))) { const h = Math.min(m[1].length + 1, 4); out.push(`<h${h}>${inline(m[2])}</h${h}>`); i++ }
    else if (/^\|/.test(l)) { const rows: string[] = []; for (; i < L.length && /^\|/.test(L[i]); i++) rows.push(L[i]); const head = rows.length > 1 && /^[|\s:-]+$/.test(rows[1]); out.push('<table>' + rows.map((r, k) => head && k === 1 ? '' : `<tr>${cells(r).map(c => head && !k ? `<th>${c}</th>` : `<td>${c}</td>`).join('')}</tr>`).join('') + '</table>') }
    else if ((m = /^(- |\d+\. )/.exec(l))) {
      // An item goes on over its indented lines, which may hold a list or code of their own.
      const tag = m[1] === '- ' ? 'ul' : 'ol', at = tag === 'ul' ? /^- / : /^\d+\. /, items: string[][] = [];
      for (; i < L.length; i++) { if (at.test(L[i])) items.push([L[i].replace(at, '')]); else if (/^\s+\S/.test(L[i]) || !L[i].trim() && /^\s+\S/.test(L[i + 1] ?? '')) items.at(-1)!.push(L[i].replace(/^ {1,3}/, '')); else break }
      const start = tag === 'ol' ? parseInt(m[1]) : 1;
      out.push(`<${tag}${start > 1 ? ` start="${start}"` : ''}>${items.map(x => `<li>${x.length > 1 ? md(x.join('\n')).replace(/^<p>([^]*?)<\/p>/, '$1') : inline(x[0])}</li>`).join('')}</${tag}>`);
    }
    else { const p: string[] = []; do p.push(L[i++].trim()); while (i < L.length && L[i].trim() && !/^(\s*```|#+ |\||- |\d+\. )/.test(L[i])); out.push(`<p>${inline(p.join(' '))}</p>`) }
  }
  return out.join('');
}
