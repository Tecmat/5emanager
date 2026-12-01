import { describe, expect, it } from 'vitest';
import { contrastRatio, relLuminance, wcagLevel } from '../src/contrast.js';

describe('lotto 9: contrasto WCAG', () => {
  it('nero su bianco = 21:1 (AAA), bianco su nero = 21:1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(wcagLevel(contrastRatio('#000', '#fff'))).toBe('AAA');
  });

  it('stesso colore = 1:1 (fail); grigio su bianco cade sotto AA', () => {
    expect(contrastRatio('#808080', '#808080')).toBeCloseTo(1, 1);
    expect(wcagLevel(contrastRatio('#808080', '#ffffff'))).toBe('AA large'); // ~3.9
    expect(wcagLevel(contrastRatio('#767676', '#ffffff'))).toBe('AA'); // ~4.54
  });

  it('palette alto contrasto: accenti AAA su sfondo nero/bianco', () => {
    expect(wcagLevel(contrastRatio('#ffd60a', '#000000'))).toBe('AAA');
    expect(wcagLevel(contrastRatio('#0047ab', '#ffffff'))).toBe('AAA');
    expect(relLuminance('#zzzzzz')).toBe(0); // hex non valido -> 0, non crash
  });
});
