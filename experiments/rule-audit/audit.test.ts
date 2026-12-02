import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { DatasetProfile } from '../../packages/engine-client/src';
import { evaluateRules, DEFAULT_THRESHOLDS, type RunSummary, type Suggestion } from '../../packages/rules/src';
import { expect, test } from 'vitest';
import { applyToProject } from '../../apps/web/src/pipeline/apply';
import { buildEarlyPipeline, buildTrainingPipeline } from '../../apps/web/src/pipeline/build';
import { modelInfo } from '../../apps/web/src/pipeline/models';
import { metricInfo } from '../../apps/web/src/runs/metrics';
import { defaultRoles, METRIC_OF_GOAL, TASK_OF_GOAL } from '../../apps/web/src/pipeline/guess';
import { initialProject, type Goal, type ProjectState } from '../../apps/web/src/state/project';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DATA = path.join(ROOT, '.local/datasets');
const PY = path.join(ROOT, '.local/env/bin/python');
const BRIDGE = path.join(import.meta.dirname, 'bridge.py');
const OUT = path.join(ROOT, '.local/rule-audit.json');

interface Case {
  file: string;
  goal: Goal;
  target: string;
  note: string;
}
const CASES: Case[] = [
  { file: 'iris', goal: 'category', target: 'species', note: 'tiny, clean, three balanced classes' },
  { file: 'titanic', goal: 'category', target: 'Survived', note: 'small, mixed types, missing ages, many identifier-like columns' },
  { file: 'telco', goal: 'category', target: 'Churn', note: 'customer table, text numbers, uneven classes' },
  { file: 'adult', goal: 'category', target: 'income', note: '48,842 rows, many text columns, uneven classes' },
  { file: 'california', goal: 'number', target: 'MedHouseVal', note: '20,640 rows, all numbers, skewed columns' },
];
const MODELS = [null, 'linear_baseline', 'mlp', 'random_forest'] as const;

const bridge = (...args: string[]): any =>
  JSON.parse(execFileSync(PY, [BRIDGE, ...args], { maxBuffer: 1 << 28, encoding: 'utf8' }));

/** Writes a scratch file inside the repository's ignored folder and returns its path. */
function scratch(name: string, value: unknown): string {
  const file = path.join(ROOT, '.local', `audit-${name}.json`);
  fs.writeFileSync(file, JSON.stringify(value));
  return file;
}

const user = (value: string | number | boolean) => ({ value, source: 'user' as const });

function context(project: ProjectState, raw: DatasetProfile, train: DatasetProfile | undefined) {
  const { pipeline } = buildTrainingPipeline(project);
  return {
    raw,
    ...(train ? { train } : {}),
    pipeline,
    task: pipeline.task.type,
    runs: [],
    testUsed: false,
    settings: { mode: 'guided' as const, disabledGroups: [], engine: 'browser' as const },
    thresholds: DEFAULT_THRESHOLDS,
  };
}

const rows: unknown[] = [];

for (const c of CASES) {
  test(`${c.file}`, () => {
    const csv = path.join(DATA, `${c.file}.csv`);
    if (!fs.existsSync(csv)) throw new Error(`Missing ${csv}: run experiments/rule-audit/fetch.py`);
    const raw = bridge('open', csv) as unknown as DatasetProfile;
    const roles = defaultRoles(raw);
    roles[c.target] = 'target';
    const base: ProjectState = {
      ...initialProject(),
      goal: c.goal,
      dataset: { name: c.file, source: 'file', settings: {}, profile: raw },
      roles,
      metric: null,
    };
    // the split needs the early pipeline, which the app builds the same way
    const early = buildEarlyPipeline(base).pipeline;
    const tmp = path.join(ROOT, '.local', `audit-${c.file}.json`);
    fs.writeFileSync(tmp, JSON.stringify(early));
    const result = bridge('early', csv, tmp) as { trainProfile?: DatasetProfile; rows: Record<string, number> };
    fs.rmSync(tmp);
    expect(result.trainProfile).toBeDefined();
    const split = { ...base, splitResult: { rows: result.rows, ...(result.trainProfile ? { trainProfile: result.trainProfile } : {}) } };

    for (const model of MODELS) {
      for (const stage of ['before split', 'after split'] as const) {
        if (model !== null && stage === 'before split') continue;
        let project: ProjectState = stage === 'before split' ? base : split;
        if (model) {
          const algorithm =
            model === 'linear_baseline'
              ? c.goal === 'number'
                ? 'linear_regression'
                : 'logistic_regression'
              : model;
          project = { ...project, model: { algorithm, params: {}, preset: 'balanced' } };
        }
        const found: Suggestion[] = evaluateRules(context(project, raw, stage === 'after split' ? result.trainProfile : undefined));
        rows.push({
          dataset: c.file,
          note: c.note,
          rows: raw.rows,
          columns: raw.columnCount,
          metric: METRIC_OF_GOAL[c.goal],
          task: TASK_OF_GOAL[c.goal],
          stage,
          model,
          suggestions: found.map((s) => ({
            rule: s.ruleId,
            severity: s.severity,
            target: s.target.name ?? s.target.kind,
            message: s.message,
            evidence: s.evidence,
          })),
        });
      }
    }

    // ---- the beginner path: apply what the rules advise, then train three models --------------
    let project: ProjectState = split;
    let rawNow = raw;
    let train = result.trainProfile;
    const applied: string[] = [];
    const isModelStage = (id: string) => id.startsWith('M') || id.startsWith('R');
    const seen = new Set<string>();
    const refresh = (reload: boolean): void => {
      const settingsFile = scratch(`${c.file}-settings`, project.dataset?.settings ?? {});
      if (reload) {
        rawNow = bridge('open', csv, settingsFile) as DatasetProfile;
        project = {
          ...project,
          dataset: { ...(project.dataset as NonNullable<ProjectState['dataset']>), profile: rawNow },
        };
      }
      const again = scratch(`${c.file}-early`, buildEarlyPipeline(project).pipeline);
      const next = bridge('early', csv, again, settingsFile) as {
        trainProfile?: DatasetProfile;
        rows: Record<string, number>;
      };
      train = next.trainProfile;
      project = { ...project, splitResult: { rows: next.rows, ...(train ? { trainProfile: train } : {}) } };
    };
    // One suggestion at a time, as a person would: apply the first way to act on the top one, look again.
    for (let step = 0; step < 80; step++) {
      const open = evaluateRules(context(project, rawNow, train)).find(
        (x) => x.actions.length > 0 && !x.alternativeTo && !isModelStage(x.ruleId) && !seen.has(x.fingerprint),
      );
      if (!open) break;
      seen.add(open.fingerprint);
      const after = applyToProject(project, open.actions[0]?.patch ?? []);
      project = {
        ...project,
        roles: after.changes.roles,
        tidy: after.changes.tidy,
        split: after.changes.split,
        metric: after.changes.metric,
        prepare: after.changes.prepare,
        dataset: { ...(project.dataset as NonNullable<ProjectState['dataset']>), settings: after.changes.loadSettings },
      };
      applied.push(`${open.ruleId}${open.target.name ? `:${open.target.name}` : ''}`);
      if (after.reload || open.ruleId.startsWith('S') || open.ruleId.startsWith('T')) refresh(after.reload);
    }
    refresh(false);

    const metric = METRIC_OF_GOAL[c.goal];
    const algorithms = [c.goal === 'number' ? 'linear_regression' : 'logistic_regression', 'random_forest', 'mlp'];
    const jobs = algorithms.map((algorithm) => {
      let withModel: ProjectState = {
        ...project,
        model: {
          algorithm,
          params: Object.fromEntries(
            Object.entries(modelInfo(algorithm)?.presets.balanced ?? {}).map(([k, v]) => [k, { value: v, source: 'user' as const }]),
          ),
          preset: 'balanced',
        },
      };
      // the model screen's own advice (scaling) is followed too
      for (const x of evaluateRules(context(withModel, rawNow, train)).filter((y) => y.ruleId.startsWith('M01'))) {
        const after = applyToProject(withModel, x.actions[0]?.patch ?? []);
        withModel = { ...withModel, prepare: after.changes.prepare };
      }
      return { id: `run_${algorithm}`, algorithm, project: withModel, pipeline: buildTrainingPipeline(withModel).pipeline };
    });
    const settingsFile = scratch(`${c.file}-settings`, project.dataset?.settings ?? {});
    const jobsFile = scratch(`${c.file}-jobs`, {
      runs: jobs.map((j) => ({ id: j.id, pipeline: j.pipeline })),
      test: 'run_random_forest',
    });
    const trained = bridge('train', csv, jobsFile, settingsFile) as {
      id: string;
      outcome: { status: string; durationMs: number; train?: Record<string, number>; validation?: Record<string, number>; fit?: Record<string, unknown>; classRecall?: RunSummary['classRecall']; error?: { code: string; message: string } };
      test?: { test: Record<string, number> };
    }[];
    const info = metricInfo(metric);
    const runs: RunSummary[] = trained.map((t) => {
      const job = jobs.find((j) => j.id === t.id) as (typeof jobs)[number];
      const fit = t.outcome.fit ?? {};
      return {
        id: t.id,
        modelNode: 'm1',
        algorithm: job.algorithm,
        metric,
        higherIsBetter: info.higherIsBetter,
        trainScore: t.outcome.train?.[metric] ?? null,
        validationScore: t.outcome.validation?.[metric] ?? null,
        settings: {},
        baseline: job.algorithm.endsWith('_regression'),
        status: t.outcome.status === 'succeeded' ? 'succeeded' : 'failed',
        ...(t.outcome.error ? { errorCode: t.outcome.error.code } : {}),
        ...(typeof fit['stopped'] === 'string' ? { stopped: fit['stopped'] } : {}),
        ...(Array.isArray(fit['trainLoss']) ? { trainLoss: fit['trainLoss'] as number[] } : {}),
        ...(Array.isArray(fit['valLoss']) ? { validationLoss: fit['valLoss'] as number[] } : {}),
        ...(t.outcome.classRecall ? { classRecall: t.outcome.classRecall } : {}),
        ...(t.test ? { testScore: t.test.test[metric] ?? null } : {}),
      };
    });
    // Each run is looked at as the newest one, which is what the person sees right after it finishes.
    const afterRuns = jobs.flatMap((job, k) => {
      const seenSoFar = runs.slice(0, k + 1);
      const found = evaluateRules({
        ...context(job.project, rawNow, train),
        runs: seenSoFar,
        testUsed: seenSoFar.some((r) => r.testScore !== null && r.testScore !== undefined),
      });
      return found.filter((x) => /^R/.test(x.ruleId) || (k === 0 && false));
    });
    const afterModelPicked = evaluateRules({
      ...context((jobs[1] as (typeof jobs)[number]).project, rawNow, train),
      runs: [],
    });
    rows.push({
      dataset: c.file,
      note: c.note,
      rows: raw.rows,
      columns: raw.columnCount,
      metric,
      task: TASK_OF_GOAL[c.goal],
      stage: 'after following the advice and training',
      applied,
      model: 'random_forest',
      runs: runs.map((r) => ({ algorithm: r.algorithm, status: r.status, errorCode: r.errorCode ?? null, train: r.trainScore, validation: r.validationScore, test: r.testScore ?? null, stopped: r.stopped ?? null, epochs: r.trainLoss?.length ?? null })),
      failures: trained.filter((t) => t.outcome.status !== 'succeeded').map((t) => `${t.id}: ${t.outcome.error?.message ?? t.outcome.status}`),
      suggestions: [...afterModelPicked, ...afterRuns].map((x) => ({ rule: x.ruleId, severity: x.severity, target: x.target.name ?? x.target.kind, message: x.message, evidence: x.evidence })),
    });
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
  });
}
void user;
