import { CODE_TEMPLATES, type CodeTemplate } from '@noesis/registry';
import type { TableView as View } from '@noesis/engine-client';
import { useState } from 'react';
import { stepTitle } from '../pipeline/versions';
import { buildEarlyPipeline } from '../pipeline/build';
import { useDock } from '../state/dock';
import { fetchTable } from '../state/preview';
import { useProject, type PrepareStep } from '../state/project';
import { requestRun, useRun } from '../state/run';
import { recordEdit } from '../state/suggestions';
import { TableView } from './TableView';

const MODES: [CodeTemplate['mode'], string, string][] = [
  [
    'each',
    'Change every part the same way',
    'transform(df) is applied to the training, validation and test rows one part at a time, and to new rows. It learns nothing, so nothing can leak.',
  ],
  [
    'train',
    'Change the training rows only',
    'transform(df) sees the training rows only: add or remove rows, for example oversampling. The validation and test rows are left alone.',
  ],
  [
    'learn',
    'Learn from the training rows, then change every part',
    'fit(train) sees the training rows only and returns what it learned; transform(df, state) applies it to every part and to new rows.',
  ],
];

const BLANK = `def transform(df):
    # df is a pandas table. pd, np, TARGET and SEED are ready to use.
    # Change it and return it, for example: df["total"] = df["a"] + df["b"]
    return df
`;

const firstFree = (steps: PrepareStep[]): string => {
  const used = new Set(steps.map((s) => s.id));
  let n = 1;
  while (used.has(`p${n}`)) n++;
  return `p${n}`;
};

function asStep(id: string, code: string, mode: string, placement: string): PrepareStep {
  return {
    id,
    type: 'custom_code',
    params: {
      code: { value: code, source: 'user' },
      mode: { value: mode, source: 'user' },
      placement: { value: placement, source: 'user' },
    },
  };
}

/**
 * A place to write your own Python for the table: oversampling, a formula, a filter, anything
 * pandas and numpy can do. It is tried on a copy first, and kept as a step (and as a version)
 * only when you add it.
 */
export function CodeWindow() {
  const project = useProject();
  const running = useRun((r) => r.running);
  const close = useDock((d) => d.close);
  const [code, setCode] = useState(BLANK);
  const [mode, setMode] = useState<CodeTemplate['mode']>('each');
  const [placement, setPlacement] = useState<CodeTemplate['placement']>('end');
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const mine = project.prepare.filter((s) => s.type === 'custom_code');
  const task = project.goal === 'category' ? 'classification' : 'regression';
  const ready = project.splitResult !== null;

  const candidate = (): { next: PrepareStep[]; id: string } => {
    const id = editing ?? firstFree(project.prepare);
    const step = asStep(id, code, mode, placement);
    return {
      id,
      next: editing
        ? project.prepare.map((s) => (s.id === editing ? step : s))
        : [...project.prepare, step],
    };
  };

  const test = async (): Promise<void> => {
    const { next, id } = candidate();
    setTesting(true);
    setProblem(null);
    try {
      const table = await fetchTable({ ...project, prepare: next }, id, 'train');
      setView(table);
    } catch (e) {
      setView(null);
      setProblem(
        e instanceof Error
          ? e.message.replace(/^E_CUSTOM_CODE:\s*/, '')
          : 'The code could not be run.',
      );
    } finally {
      setTesting(false);
    }
  };

  const keep = (): void => {
    const { next } = candidate();
    recordEdit(editing ? 'Change your own code' : 'Add your own code');
    useProject.setState({ prepare: next });
    void requestRun().catch(() => undefined);
    setEditing(null);
  };

  const load = (t: CodeTemplate): void => {
    setCode(t.code);
    setMode(t.mode);
    setPlacement(t.placement);
    setEditing(null);
    setView(null);
    setProblem(null);
  };

  const modeHelp = MODES.find((m) => m[0] === mode)?.[2] ?? '';
  const outOfPlace = !ready;

  return (
    <div className="code-window">
      <div className="code-main">
        <div className="row-between">
          <h2 className="h-sub">Your own code</h2>
          <button type="button" onClick={close}>
            Close
          </button>
        </div>
        <p className="muted small">
          Python with pandas and numpy, running here in your browser on your data. It has no
          network, and it cannot see the test rows. Use it for anything the other steps do not
          cover: oversampling the rarer classes, a filter, a formula, cleaning text.
        </p>
        {outOfPlace && (
          <p className="notice warn">
            Your code runs after the split. Make the split first (the Split screen), then come back.
          </p>
        )}
        <label className="field">
          <span className="field-label">Start from</span>
          <select
            value=""
            onChange={(e) => {
              const t = CODE_TEMPLATES.find((x) => x.id === e.target.value);
              if (t) load(t);
            }}
          >
            <option value="">Choose an example…</option>
            {CODE_TEMPLATES.filter((t) => t.tasks.includes(task)).map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <textarea
          className="code-editor"
          aria-label="Python code"
          spellCheck={false}
          value={code}
          rows={16}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Tab') return;
            e.preventDefault();
            const el = e.currentTarget;
            const at = el.selectionStart;
            setCode(code.slice(0, at) + '    ' + code.slice(el.selectionEnd));
            requestAnimationFrame(() => el.setSelectionRange(at + 4, at + 4));
          }}
        />
        <div className="row">
          <label>
            What it may do{' '}
            <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              {MODES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Where it runs{' '}
            <select
              value={placement}
              onChange={(e) => setPlacement(e.target.value as typeof placement)}
            >
              <option value="end">At the end (everything is numbers)</option>
              <option value="before_encoding">Before text is turned into numbers</option>
            </select>
          </label>
        </div>
        <p className="muted small">{modeHelp}</p>
        <div className="row">
          <button
            type="button"
            disabled={testing || running || outOfPlace}
            onClick={() => void test()}
          >
            {testing ? 'Trying…' : 'Try it on a copy'}
          </button>
          <button type="button" className="primary" disabled={running || outOfPlace} onClick={keep}>
            {editing ? 'Save the changes' : 'Add to the pipeline'}
          </button>
          {editing && (
            <button type="button" onClick={() => setEditing(null)}>
              Add as a new step instead
            </button>
          )}
        </div>
        {problem && (
          <p className="notice error" role="alert">
            {problem}
          </p>
        )}
        {view && !problem && <TableView view={view} />}
        {mine.length > 0 && (
          <section aria-label="Your code steps">
            <h2 className="h-sub">Your code steps</h2>
            <ul className="plain">
              {mine.map((s) => (
                <li key={s.id} className="row">
                  <span>
                    {stepTitle(
                      buildEarlyPipeline(project).pipeline.nodes.find((n) => n.id === s.id) ?? {
                        id: s.id,
                        type: 'custom_code',
                        params: s.params,
                      },
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCode(String(s.params['code']?.value ?? ''));
                      setMode((s.params['mode']?.value as typeof mode) ?? 'each');
                      setPlacement((s.params['placement']?.value as typeof placement) ?? 'end');
                      setEditing(s.id);
                      setView(null);
                      setProblem(null);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => {
                      recordEdit('Remove your own code');
                      useProject.setState({
                        prepare: project.prepare.filter((x) => x.id !== s.id),
                      });
                      void requestRun().catch(() => undefined);
                      if (editing === s.id) setEditing(null);
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <aside className="code-help" aria-label="About your code">
        <h2 className="h-sub">What you can use</h2>
        <ul className="small">
          <li>
            <code>df</code>: the table, a pandas DataFrame.
          </li>
          <li>
            <code>pd</code> and <code>np</code>: pandas and numpy, already imported. Other libraries
            the engine has (scikit-learn, scipy) can be imported.
          </li>
          <li>
            <code>TARGET</code>: the name of the column being predicted. <code>SEED</code>: the
            project's seed, so your randomness repeats.
          </li>
          <li>Return the table. In the first two modes the target column must stay.</li>
          <li>
            Your code is written into the exported script and notebook as it is, and runs on new
            rows when you predict.
          </li>
        </ul>
        <p className="muted small">
          This page has no network access of its own, so code in a project file cannot send your
          data anywhere. Still, read code you did not write before running it.
        </p>
      </aside>
    </div>
  );
}
