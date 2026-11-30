import { describe, expect, it } from 'vitest';
import { measureCells } from '../src/index.js';

describe('measureCells (righello sulla mappa tattica)', () => {
  it('distanze in linea retta: celle = ft/5', () => {
    expect(measureCells(0, 0, 4, 0)).toEqual({ cells: 4, ft: 20 });
    expect(measureCells(3, 3, 3, 8)).toEqual({ cells: 5, ft: 25 });
  });
  it('diagonale: vale il movimento a re (Chebyshev), non la diagonale euclidea', () => {
    expect(measureCells(0, 0, 3, 3)).toEqual({ cells: 3, ft: 15 });
    expect(measureCells(0, 0, 2, 5)).toEqual({ cells: 5, ft: 25 });
  });
  it('stessa cella = 0', () => {
    expect(measureCells(2, 2, 2, 2)).toEqual({ cells: 0, ft: 0 });
  });
  it('simmetrica', () => {
    expect(measureCells(1, 1, 6, 4)).toEqual(measureCells(6, 4, 1, 1));
  });
});
