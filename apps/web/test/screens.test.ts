import { describe, expect, it } from 'vitest';
import { SCREENS, screenStatus } from '../src/screens';

describe('screen status', () => {
  it('marks the current screen and keeps later ones locked until the earlier ones are done', () => {
    expect(screenStatus('project', 'project', []).status).toBe('current');
    expect(screenStatus('data', 'project', [])).toMatchObject({
      status: 'locked',
      reason: 'Press Next on "Project" to open this step.',
    });
    expect(screenStatus('data', 'project', ['project']).status).toBe('todo');
  });

  it('keeps finished screens open', () => {
    expect(screenStatus('project', 'data', ['project']).status).toBe('done');
  });

  it('has every one of the fourteen screens available, each locked behind the one before it', () => {
    expect(SCREENS.every((s) => s.available)).toBe(true);
    expect(
      screenStatus(
        'test',
        'explain',
        SCREENS.slice(0, 11).map((s) => s.id),
      ),
    ).toMatchObject({
      status: 'locked',
      reason: 'Press Next on "Explain" to open this step.',
    });
    expect(
      screenStatus(
        'export',
        'test',
        SCREENS.slice(0, 13).map((s) => s.id),
      ).status,
    ).toBe('todo');
  });

  it('lists the fourteen screens in order', () => {
    expect(SCREENS.map((s) => s.id).slice(0, 5)).toEqual([
      'project',
      'data',
      'target',
      'tidy',
      'split',
    ]);
    expect(SCREENS).toHaveLength(14);
  });
});
