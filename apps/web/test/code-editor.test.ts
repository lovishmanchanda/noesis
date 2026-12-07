import { describe, expect, it } from 'vitest';
import { errorLine } from '../src/components/CodeEditor';

describe('the line an error points at', () => {
  it('reads the line number from the engine message', () => {
    expect(
      errorLine('your code failed in transform on line 3 (df.nothing): AttributeError: x'),
    ).toBe(3);
    expect(errorLine('SyntaxError on line 12: invalid syntax')).toBe(12);
  });
  it('is null when there is none', () => {
    expect(errorLine(null)).toBeNull();
    expect(errorLine('must return a table')).toBeNull();
  });
});
