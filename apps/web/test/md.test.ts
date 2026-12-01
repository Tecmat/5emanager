// @vitest-environment jsdom
/** mdInline: mini-markdown della chat (grassetto/corsivo/codice/barrato, senza XSS) */
import { describe, expect, it } from 'vitest';
import { mdInline } from '../src/md.js';

describe('mdInline', () => {
  it('testo semplice resta un segmento solo', () => {
    expect(mdInline('ciao mondo')).toEqual([{ text: 'ciao mondo' }]);
  });
  it('grassetto, corsivo, codice, barrato', () => {
    expect(mdInline('**grassetto**')).toEqual([{ text: 'grassetto', b: true }]);
    expect(mdInline('*corsivo*')).toEqual([{ text: 'corsivo', i: true }]);
    expect(mdInline('_corsivo_')).toEqual([{ text: 'corsivo', i: true }]);
    expect(mdInline('`codice`')).toEqual([{ text: 'codice', c: true }]);
    expect(mdInline('~~barrato~~')).toEqual([{ text: 'barrato', s: true }]);
  });
  it('mix di testo e marker', () => {
    expect(mdInline('tira **1d20** e aggiungi `+3`')).toEqual([
      { text: 'tira ' },
      { text: '1d20', b: true },
      { text: ' e aggiungi ' },
      { text: '+3', c: true },
    ]);
  });
  it('marker non chiusi restano testo normale (niente crash)', () => {
    expect(mdInline('questo **non chiude')).toEqual([{ text: 'questo **non chiude' }]);
    expect(mdInline('*apto')).toEqual([{ text: '*apto' }]);
  });
  it('niente HTML: <script> resta testo', () => {
    const segs = mdInline('<script>alert(1)</script>');
    expect(segs.every((s) => s.text.includes('<script>') || !s.b)).toBe(true);
    expect(segs.map((s) => s.text).join('')).toBe('<script>alert(1)</script>');
  });
});
