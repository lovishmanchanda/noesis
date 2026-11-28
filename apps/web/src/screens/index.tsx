import { Suspense, lazy, type ReactNode } from 'react';
import type { ScreenId } from '../screens';
import { DataScreen } from './DataScreen';
import { ProjectScreen } from './ProjectScreen';
import type { SampleInfo } from './Startup';
import { TargetScreen } from './TargetScreen';

// The first screens load with the page. The rest load when first visited, so the page starts
// with less code to download and parse.
const screen = <K extends string>(load: () => Promise<Record<K, () => ReactNode>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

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
  return <Suspense fallback={<Loading />}>{choose(id, samples, onSample)}</Suspense>;
}
