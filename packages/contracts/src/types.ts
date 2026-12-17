// Shared contracts. Later stages implement against these; change them only on purpose.

import type { EXPERIMENT_KINDS, WORKFLOW_STEPS } from './constants';

export type ExperimentKind = (typeof EXPERIMENT_KINDS)[number];
export type WorkflowStep = (typeof WORKFLOW_STEPS)[number];

export type ExperimentStatus = 'passed' | 'failed' | 'error' | 'skipped';
export type StepStatus = 'pending' | 'running' | 'completed' | 'interrupted' | 'failed' | 'skipped';

/** One broken rule found by an experiment, e.g. "one order per idempotency key". */
export interface InvariantViolation {
  invariant: string;
  expected: unknown;
  actual: unknown;
}

/** One step in a recorded failure, replayed in order with the same timing. */
export interface ReplayEvent {
  /** Milliseconds after the experiment started. */
  atMs: number;
  type: 'http' | 'webhook' | 'job' | 'crash' | 'delay' | 'db';
  payload: Record<string, unknown>;
}

/** Everything needed to reproduce a failure exactly (feature A: Failure Replay). */
export interface FailureReplay {
  id: string;
  kind: ExperimentKind;
  commitSha: string;
  config: Record<string, unknown>;
  seed?: number;
  initialState: Record<string, unknown>;
  events: ReplayEvent[];
  expected: unknown;
  actual: unknown;
  recordedAt: string;
}

export interface ExperimentResult {
  experimentId: string;
  kind: ExperimentKind;
  status: ExperimentStatus;
  startedAt: string;
  finishedAt: string;
  violations: InvariantViolation[];
  replay?: FailureReplay;
  error?: string;
}

/** Independent checks a repair must pass before a PR is opened (feature C). */
export interface RepairEvidence {
  originalFailureReproduced: boolean;
  experimentPassesAfterRepair: boolean;
  existingTestsPass: boolean;
  extraScenariosPass: boolean;
  sonarQualityGate: 'passed' | 'failed' | 'unknown';
  protectedTestsUnchanged: boolean;
}
