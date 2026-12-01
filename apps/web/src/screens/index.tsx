import { Suspense, lazy, type ReactNode } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { ScreenId } from '../screens';
import { DataScreen } from './DataScreen';
import { ProjectScreen } from './ProjectScreen';
import type { SampleInfo } from './Startup';
import { TargetScreen } from './TargetScreen';

// The first screens load with the page. The rest load when first visited, so the page starts
// with less code to download and parse.
const screen = <K extends string>(load: () => Promise<Record<K, () => ReactNode>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const loaders = [
  () => import('./TidyScreen'),
  () => import('./SplitScreen'),
  () => import('./ExploreScreen'),
  () => import('./MissingScreen'),
  () => import('./FeaturesScreen'),
  () => import('./ModelScreen'),
  () => import('./TrainScreen'),
  () => import('./CompareScreen'),
  () => import('./ExplainScreen'),
  () => import('./TestScreen'),
  () => import('./ExportScreen'),
];

/**
 * Fetches the screens that were left out of the first download, one at a time while the browser
 * is idle, so moving to the next screen never waits for the network.
 */
export function preloadScreens(): void {
  const idle: (fn: () => void) => void =
    typeof requestIdleCallback === 'function'
      ? (fn) => requestIdleCallback(fn, { timeout: 5000 })
      : (fn) => setTimeout(fn, 2000);
  let next = 0;
  const step = (): void => {
    const load = loaders[next++];
    if (!load) return;
    void load()
      .catch(() => undefined)
      .then(() => idle(step));
  };
  idle(step);
}

const TidyScreen = screen(() => import('./TidyScreen'), 'TidyScreen');
const SplitScreen = screen(() => import('./SplitScreen'), 'SplitScreen');
const ExploreScreen = screen(() => import('./ExploreScreen'), 'ExploreScreen');
const MissingScreen = screen(() => import('./MissingScreen'), 'MissingScreen');
const FeaturesScreen = screen(() => import('./FeaturesScreen'), 'FeaturesScreen');
const ModelScreen = screen(() => import('./ModelScreen'), 'ModelScreen');
const TrainScreen = screen(() => import('./TrainScreen'), 'TrainScreen');
const CompareScreen = screen(() => import('./CompareScreen'), 'CompareScreen');
const ExplainScreen = screen(() => import('./ExplainScreen'), 'ExplainScreen');
const TestScreen = screen(() => import('./TestScreen'), 'TestScreen');
const ExportScreen = screen(() => import('./ExportScreen'), 'ExportScreen');

function Loading() {
  return (
    <p className="muted" role="status">
      Loading…
    </p>
  );
}

function choose(
  id: ScreenId,
  samples: SampleInfo[],
  onSample: (s: SampleInfo) => Promise<void>,
): ReactNode {
  switch (id) {
    case 'project':
      return <ProjectScreen />;
    case 'data':
      return <DataScreen samples={samples} onSample={onSample} />;
    case 'target':
      return <TargetScreen />;
    case 'tidy':
      return <TidyScreen />;
    case 'split':
      return <SplitScreen />;
    case 'explore':
      return <ExploreScreen />;
    case 'missing':
      return <MissingScreen />;
    case 'features':
      return <FeaturesScreen />;
    case 'model':
      return <ModelScreen />;
    case 'train':
      return <TrainScreen />;
    case 'compare':
      return <CompareScreen />;
    case 'explain':
      return <ExplainScreen />;
    case 'test':
      return <TestScreen />;
    case 'export':
      return <ExportScreen />;
  }
}

export function renderScreen(
  id: ScreenId,
  samples: SampleInfo[],
  onSample: (s: SampleInfo) => Promise<void>,
): ReactNode {
  return (
    <ErrorBoundary key={id}>
      <Suspense fallback={<Loading />}>{choose(id, samples, onSample)}</Suspense>
    </ErrorBoundary>
  );
}
