import { EXPERIMENT_KINDS, WORKFLOW_STEPS } from './constants';
import type { ExperimentKind, RepairEvidence, WorkflowStep } from './types';

export function isExperimentKind(value: unknown): value is ExperimentKind {
  return typeof value === 'string' && (EXPERIMENT_KINDS as readonly string[]).includes(value);
}

export function isWorkflowStep(value: unknown): value is WorkflowStep {
  return typeof value === 'string' && (WORKFLOW_STEPS as readonly string[]).includes(value);
}

/**
 * A repair is ready for human review only when every independent check passed.
 * The repair agent never sets this itself.
 */
export function isReadyForReview(evidence: RepairEvidence): boolean {
  return (
    evidence.originalFailureReproduced &&
    evidence.experimentPassesAfterRepair &&
    evidence.existingTestsPass &&
    evidence.extraScenariosPass &&
    evidence.protectedTestsUnchanged &&
    evidence.sonarQualityGate === 'passed'
  );
}
