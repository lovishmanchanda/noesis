import type { TableView } from '@noesis/engine-client';
import { nodeHashes } from '@noesis/schema';
import { buildEarlyPipeline } from '../pipeline/build';
import { restoreCache } from './cache';
import { getEngine } from './engine';
import type { ProjectState } from './project';
import { getDataKey } from './run';

export type ShownPart = 'train' | 'validation' | 'all';

/**
 * The first rows of the table as it leaves one step of this project's pipeline. Steps that did not
 * change come from the result cache, so looking is quick. The test rows cannot be asked for.
 */
export async function fetchTable(
  project: ProjectState,
  node: string,
  part: ShownPart,
  rows = 50,
): Promise<TableView> {
  const { pipeline, issues } = buildEarlyPipeline(project);
  if (issues.length > 0) throw new Error(issues[0]?.message ?? 'The choices are not complete yet');
  const hashes = await nodeHashes(pipeline, await getDataKey());
  await restoreCache(hashes);
  return getEngine().tableAfter(JSON.stringify(pipeline), hashes, node, part, rows);
}
