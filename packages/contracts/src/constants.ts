export const EXPERIMENT_KINDS = [
  'duplicate-delivery',
  'request-retry',
  'worker-crash',
  'concurrent-execution',
  'delayed-ack',
  'transaction-interruption',
] as const;

/** Order of the overnight workflow. Each step is a checkpoint Omega can resume from. */
export const WORKFLOW_STEPS = [
  'analyze-repo',
  'prepare-env',
  'baseline',
  'run-experiments',
  'analyze-failures',
  'repair',
  'verify',
  'open-pr',
  'morning-report',
] as const;
