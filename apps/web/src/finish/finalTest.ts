import type { RunRecord } from '../runs/records';
import { saveRun } from '../runs/store';
import { getEngine } from '../state/engine';
import { ensureModel } from './model';

export const FIRST_REASON = 'First final test';

/** Whether the test rows have been scored for this run already. */
export const testWasUsed = (run: RunRecord): boolean => run.testAccess.length > 0;

/**
 * Scores a run on the test rows. The first time needs only the click; every later time needs a
 * written reason, which is kept in the run's record next to the date.
 */
export async function runFinalTest(run: RunRecord, reason?: string): Promise<RunRecord> {
  const unlock = reason?.trim() ?? '';
  if (testWasUsed(run) && !unlock)
    throw new Error('The test set was already used for this model. Give a reason to unlock it.');
  await ensureModel(run);
  const metrics = Object.keys(run.metrics.validation ?? {});
  const result = await getEngine().finalTest(run.runId, metrics, unlock);
  const updated: RunRecord = {
    ...run,
    metrics: { ...run.metrics, test: result.test },
    testInterval: result.interval,
    testRows: result.rows,
    testAccess: [
      ...run.testAccess,
      { at: new Date().toISOString(), reason: unlock || FIRST_REASON },
    ],
  };
  await saveRun(updated);
  return updated;
}
