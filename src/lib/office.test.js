import { describe, expect, it } from 'vitest';
import { columnName, evaluateSpreadsheet, parseCsv, sanitizeRichText, stringifyCsv } from './office.js';

describe('offline Office helpers', () => {
  it('maps spreadsheet columns beyond Z', () => {
    expect(columnName(0)).toBe('A');
    expect(columnName(25)).toBe('Z');
    expect(columnName(26)).toBe('AA');
    expect(columnName(701)).toBe('ZZ');
  });

  it('evaluates arithmetic, ranges and common spreadsheet functions', () => {
    const result = evaluateSpreadsheet({
      A1: '12', A2: '8', B1: '=A1+A2*2', B2: '=SUM(A1:A2)', B3: '=AVERAGE(A1:A2)', B4: '=MAX(A1:A2)',
    });
    expect(result.B1).toBe(28);
    expect(result.B2).toBe(20);
    expect(result.B3).toBe(10);
    expect(result.B4).toBe(12);
  });

  it('reports invalid formulas and circular references clearly', () => {
    const result = evaluateSpreadsheet({ A1: '=B1', B1: '=A1', C1: '=1/0', D1: '=NOT_A_FUNCTION(2)' });
    expect(result.A1).toBe('#CYCLE!');
    expect(result.B1).toBe('#CYCLE!');
    expect(result.C1).toBe('#DIV/0!');
    expect(result.D1).toBe('#NAME?');
  });

  it('round trips quoted CSV cells and keeps newlines', () => {
    const rows = [['Name', 'Notes'], ['Alex', 'says "hello", then leaves'], ['Sam', 'line one\nline two']];
    expect(parseCsv(stringifyCsv(rows))).toEqual(rows);
  });

  it('sanitizes rich text while preserving safe formatting', () => {
    const safe = sanitizeRichText('<h1>Hello</h1><script>alert(1)</script><a href="javascript:alert(1)" onclick="x()">link</a>');
    expect(safe).toContain('<h1>Hello</h1>');
    expect(safe).toContain('link');
    expect(safe).not.toContain('<script');
    expect(safe).not.toContain('javascript:');
    expect(safe).not.toContain('onclick');
  });
});
