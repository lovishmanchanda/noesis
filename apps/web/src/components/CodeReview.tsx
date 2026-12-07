import { useEffect, useRef } from 'react';

/**
 * Shown when a project file someone else made contains Python code. The code runs only inside this
 * page, which has no network, but it is code, so it is read before it is allowed to run.
 */
export function CodeReview({
  steps,
  onOpenWithCode,
  onOpenWithout,
  onCancel,
}: {
  steps: { id: string; mode: string; code: string }[];
  onOpenWithCode: () => void;
  onOpenWithout: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className="help" aria-labelledby="review-title" onCancel={onCancel}>
      <h2 id="review-title">This project file contains code</h2>
      <p>
        {steps.length === 1 ? 'One step' : `${steps.length} steps`} of this project run Python code
        that came with the file. It runs only in this page, on your data, and the page cannot reach
        the network. Read it before you let it run.
      </p>
      {steps.map((s) => (
        <details key={s.id} open={steps.length === 1}>
          <summary>
            Step {s.id} ({s.mode})
          </summary>
          <pre className="code-preview" tabIndex={0}>
            {s.code}
          </pre>
        </details>
      ))}
      <div className="row">
        <button type="button" className="primary" onClick={onOpenWithout}>
          Open without the code
        </button>
        <button type="button" onClick={onOpenWithCode}>
          I have read it: open with the code
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
