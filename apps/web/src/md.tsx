import React from 'react';

/**
 * Mini-markdown inline per la chat: **grassetto**, *corsivo* / _corsivo_,
 * `codice`, ~~barrato~~. Ritorna segmenti tipizzati; il render usa solo nodi di
 * testo React (niente dangerouslySetInnerHTML -> niente XSS).
 */
export interface MdSeg { text: string; b?: boolean; i?: boolean; c?: boolean; s?: boolean }

export function mdInline(text: string): MdSeg[] {
  const segs: MdSeg[] = [];
  // token: **b** | *i* | _i_ | `c` | ~~s~~
  const re = /(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(_[^_\n]+_)|(`[^`\n]+`)|(~~[^~\n]+~~)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) segs.push({ text: text.slice(last, m.index) });
    const tok = m[0];
    if (tok.startsWith('**')) segs.push({ text: tok.slice(2, -2), b: true });
    else if (tok.startsWith('~~')) segs.push({ text: tok.slice(2, -2), s: true });
    else if (tok.startsWith('`')) segs.push({ text: tok.slice(1, -1), c: true });
    else if (tok.startsWith('*')) segs.push({ text: tok.slice(1, -1), i: true });
    else if (tok.startsWith('_')) segs.push({ text: tok.slice(1, -1), i: true });
    last = m.index + tok.length;
  }
  if (last < text.length) segs.push({ text: text.slice(last) });
  return segs;
}

export default function MdInline({ text }: { text: string }) {
  return (
    <>
      {mdInline(text).map((sg, i) => {
        let el: React.ReactNode = sg.text;
        if (sg.i) el = <em key={i}>{el}</em>;
        if (sg.b) el = <b key={i}>{el}</b>;
        if (sg.s) el = <s key={i}>{el}</s>;
        if (sg.c) el = <code key={i} style={{ background: 'var(--panel2)', padding: '0 4px', borderRadius: 4 }}>{el}</code>;
        return <React.Fragment key={i}>{el}</React.Fragment>;
      })}
    </>
  );
}
