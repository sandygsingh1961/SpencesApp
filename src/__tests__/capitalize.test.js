import { describe, it, expect } from 'vitest';
import { capWords } from '../utils/capitalize.js';

describe('capWords: a capital letter at the start and after each space', () => {
  it('capitalises every word', () => expect(capWords('home vegetable shop')).toBe('Home Vegetable Shop'));
  it('keeps the rest of a word as typed', () => expect(capWords('iPhone case ABC')).toBe('IPhone Case ABC'));
  it('works while typing a trailing space and after several spaces', () => {
    expect(capWords('ram ')).toBe('Ram ');
    expect(capWords('ram  kumar')).toBe('Ram  Kumar');
  });
  it('leaves digits and symbols alone', () => expect(capWords('10 kg atta, 2nd shop')).toBe('10 Kg Atta, 2nd Shop'));
  it('handles empty input', () => expect(capWords('')).toBe(''));
});
