import type { RunRecord } from '../runs/records';
import { saveRun, useRuns } from '../runs/store';
import { getEngine } from '../state/engine';
import { ensureModel } from './model';

export const FIRST_REASON = 'First final test';

/** Whether the test rows have been scored for this run already. */
export const testWasUsed = (run: RunRecord): boolean => run.testAccess.length > 0;

/** Other runs whose test rows have been opened. Choosing between models by their test scores uses the test rows to choose. */
export const otherTestedRuns = (run: RunRecord, runs: readonly RunRecord[]): RunRecord[] =>
  runs.filter((r) => r.runId !== run.runId && r.testAccess.length > 0);

/**
 * Scores a run on the test rows. The first test of the project needs only the click. Every later
 * one, whether of the same model or of another run, needs a written reason, which is kept in the
 * run's record next to the date.
 */
export async function runFinalTest(run: RunRecord, reason?: string): Promise<RunRecord> {
  const unlock = reason?.trim() ?? '';
  const opened = testWasUsed(run) || otherTestedRuns(run, useRuns.getState().runs).length > 0;
  if (opened && !unlock)
    throw new Error(
      'The test rows were already opened for this project. Give a reason to unlock them.',
    );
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
