import { useRef } from 'react';

const LINE = 20; // px: the gutter and the text must use the same line height

/** The line number a Python error message points at, or null. */
export function errorLine(message: string | null): number | null {
  const found = /on line (\d+)/.exec(message ?? '');
  return found ? Number(found[1]) : null;
}

/**
 * A plain text box for code with line numbers beside it, a tab key that inserts four spaces, and
 * a band behind the line an error points at. No colouring or completion.
 */
export function CodeEditor({
  value,
  onChange,
  problem,
  label,
  rows = 16,
}: {
  value: string;
  onChange: (code: string) => void;
  /** The message from the last failed run, so its line can be marked. */
  problem?: string | null;
  label: string;
  rows?: number;
}) {
  const gutter = useRef<HTMLDivElement>(null);
  const count = Math.max(rows, value.split('\n').length);
  const bad = errorLine(problem ?? null);
  return (
    <div className="code-box" style={{ height: rows * LINE + 24 }}>
      <div className="code-gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={bad === i + 1 ? 'bad' : ''}>
            {i + 1}
          </div>
        ))}
      </div>
      <textarea
        className="code-editor"
        aria-label={label}
        spellCheck={false}
        wrap="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return;
          e.preventDefault();
          const el = e.currentTarget;
          const at = el.selectionStart;
          onChange(value.slice(0, at) + '    ' + value.slice(el.selectionEnd));
          requestAnimationFrame(() => el.setSelectionRange(at + 4, at + 4));
        }}
      />
    </div>
  );
}
