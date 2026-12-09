import { describe, expect, it } from 'bun:test';
import { maskPhone } from './mask';

describe('maskPhone', () => {
  it('keeps the country prefix and last three digits', () => {
    expect(maskPhone('+6281234567890')).toBe('+6281******890');
  });

  it('trims surrounding whitespace before masking', () => {
    expect(maskPhone(' +6281234567890 ')).toBe('+6281******890');
  });

  it('never exposes the middle digits', () => {
    expect(maskPhone('+6281234567890')).not.toContain('23456');
  });

  it('collapses short input to a placeholder', () => {
    expect(maskPhone('12345')).toBe('***');
    expect(maskPhone('')).toBe('***');
  });
});
