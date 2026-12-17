import { describe, expect, it } from 'vitest';
import { isExperimentKind, isReadyForReview, isWorkflowStep } from './guards';
import type { RepairEvidence } from './types';

const allPassed: RepairEvidence = {
  originalFailureReproduced: true,
  experimentPassesAfterRepair: true,
  existingTestsPass: true,
  extraScenariosPass: true,
  sonarQualityGate: 'passed',
  protectedTestsUnchanged: true,
};

describe('isExperimentKind', () => {
  it('accepts known kinds', () => {
    expect(isExperimentKind('duplicate-delivery')).toBe(true);
    expect(isExperimentKind('transaction-interruption')).toBe(true);
  });

  it('rejects unknown values', () => {
    expect(isExperimentKind('kafka-rebalance')).toBe(false);
    expect(isExperimentKind(42)).toBe(false);
  });
});

describe('isWorkflowStep', () => {
  it('accepts known steps and rejects others', () => {
    expect(isWorkflowStep('repair')).toBe(true);
    expect(isWorkflowStep('deploy')).toBe(false);
  });
});

describe('isReadyForReview', () => {
  it('is true only when every check passed', () => {
    expect(isReadyForReview(allPassed)).toBe(true);
  });

  it.each([
    'originalFailureReproduced',
    'experimentPassesAfterRepair',
    'existingTestsPass',
    'extraScenariosPass',
    'protectedTestsUnchanged',
  ] as const)('is false when %s is false', (check) => {
    expect(isReadyForReview({ ...allPassed, [check]: false })).toBe(false);
  });

  it('is false unless the SonarQube gate passed', () => {
    expect(isReadyForReview({ ...allPassed, sonarQualityGate: 'failed' })).toBe(false);
    expect(isReadyForReview({ ...allPassed, sonarQualityGate: 'unknown' })).toBe(false);
  });
});
