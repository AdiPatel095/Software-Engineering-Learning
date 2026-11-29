// A small, safe Markdown renderer for what the tutor writes: headings, paragraphs, lists, fenced code, tables
// (shown as they were typed), and inline code, bold, italics and links. Nothing is ever set as HTML.

import { createElement, Fragment } from './view.ts';
import type { ReactNode } from './view.ts';

import { Code } from './kit.tsx';

function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const token = m[0];
    const k = `${key}-${m.index}`;
    if (m[1]) out.push(<code key={k} className="md__code">{token.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k}>{token.slice(2, -2)}</strong>);
    else if (m[3]) out.push(<em key={k}>{token.slice(1, -1)}</em>);
    else out.push(<a key={k} href={m[5]} target="_blank" rel="noreferrer noopener">{token.slice(1, token.indexOf(']'))}</a>);
    last = m.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ children }: { children: string }) {
  const lines = children.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  const key = () => blocks.length;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]);
      i++;
      blocks.push(<Code key={key()}>{body.join('\n')}</Code>);
    } else if (/^\s*\|/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) body.push(lines[i++]);
      blocks.push(<Code key={key()}>{body.join('\n')}</Code>);
    } else if (/^#{1,6}\s/.test(line)) {
      blocks.push(<h3 key={key()} className="t-head">{inline(line.replace(/^#{1,6}\s+/, ''))}</h3>);
      i++;
    } else if (/^\s*([-*]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+[.)])\s+/.test(lines[i])) {
        let item = lines[i++].replace(/^\s*([-*]|\d+[.)])\s+/, '');
        // A wrapped list item continues on indented lines.
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+[.)])\s+/.test(lines[i])) item += ` ${lines[i++].trim()}`;
        items.push(item);
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List key={key()} className="md__list" data-ordered={ordered ? '' : undefined}>
          {items.map((it, n) => (
            <li key={n}>{inline(it, n)}</li>
          ))}
        </List>,
      );
    } else if (!line.trim()) {
      i++;
    } else {
      const body: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|\s*\||\s*([-*]|\d+[.)])\s+)/.test(lines[i])) body.push(lines[i++]);
      blocks.push(<p key={key()}>{inline(body.join(' '))}</p>);
    }
  }
  return <div className="md selectable">{blocks}</div>;
}
