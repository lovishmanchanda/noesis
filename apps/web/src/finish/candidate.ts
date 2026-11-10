import type { RunRecord } from '../runs/records';
import { useRuns } from '../runs/store';
import { useProject } from '../state/project';

/** The run chosen on the Compare screen, if it is still there and succeeded. */
export function useCandidate(): RunRecord | undefined {
  const id = useProject((s) => s.candidate);
  return useRuns((s) => s.runs).find((r) => r.runId === id && r.status === 'succeeded');
}
