import { paramSpecs } from '@noesis/registry';
import type { SearchConfig, SearchResult, SearchSetting } from '@noesis/engine-client';
import { nodeHashes } from '@noesis/schema';
import { create } from 'zustand';
import { buildTrainingPipeline } from '../pipeline/build';
import { restoreCache } from '../state/cache';
import { getEngine } from '../state/engine';
import { useProject } from '../state/project';
import { getDataKey } from '../state/run';
import { estimateSeconds } from './guard';

/** The ranges the registry suggests for a model's settings (those marked for tuning). */
export function defaultSpace(
  algorithm: string,
  task: 'regression' | 'classification',
): Record<string, SearchSetting> {
  const out: Record<string, SearchSetting> = {};
  for (const [name, spec] of Object.entries(paramSpecs('model', algorithm, task))) {
    if (!spec.tune || (spec.type !== 'int' && spec.type !== 'float')) continue;
    out[name] = {
      type: spec.type,
      range: [spec.tune.range[0], spec.tune.range[1]],
      scale: spec.tune.scale ?? 'linear',
    };
  }
  return out;
}

/**
 * About how long a search takes: the time of one fit, for each fold of each trial. Each fold fits
 * on part of the training rows, so a little less than the whole.
 */
export function searchSeconds(
  algorithm: string,
  rows: number,
  columns: number,
  config: Pick<SearchConfig, 'nTrials' | 'folds'>,
): number {
  const share = (config.folds - 1) / config.folds;
  return (
    estimateSeconds(algorithm, Math.round(rows * share), columns) * config.nTrials * config.folds
  );
}

interface SearchState {
  running: boolean;
  result: SearchResult | null;
  error: string | null;
  /** The choices the result was found for, so it is not shown against a different model. */
  forModel: string | null;
}

export const useSearch = create<SearchState>(() => ({
  running: false,
  result: null,
  error: null,
  forModel: null,
}));

export async function runSearch(config: SearchConfig): Promise<void> {
  const project = useProject.getState();
  if (!project.model) return;
  useSearch.setState({ running: true, error: null });
  try {
    const { pipeline, issues } = buildTrainingPipeline(project);
    if (issues.length > 0)
      throw new Error(issues[0]?.message ?? 'The choices are not complete yet');
    const hashes = await nodeHashes(pipeline, await getDataKey());
    await restoreCache(hashes);
    const result = await getEngine().tuneSearch(JSON.stringify(pipeline), hashes, config);
    useSearch.setState({ result, forModel: project.model.algorithm });
  } catch (e) {
    useSearch.setState({
      error: e instanceof Error ? e.message : 'The search could not be run.',
    });
  } finally {
    useSearch.setState({ running: false });
  }
}

export async function stopSearch(): Promise<void> {
  await getEngine().cancel();
}
