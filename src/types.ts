export type FeatureCategory =
  | 'schema-transformation'
  | 'custom-validation-refinement'
  | 'error-formatting-metadata'
  | 'union-record-composition'
  | 'serialization-parsing-options';

export interface ZodFeatureVariation {
  seed: number;
  category: FeatureCategory;
  focusFeature: string;
}

export interface HarborTaskPackage {
  taskId: string;
  title: string;
  seed: number;
  category: FeatureCategory;
  repoUrl: string;
  baseCommit: string;
  instructionMd: string;
  solutionPatchDiff: string;
  verificationTestRelPath: string;
  verificationTestCode: string;
  failToPass: string[];
  passToPass: string[];
  dockerfileContent: string;
  taskTomlContent: string;
}

export interface HarborCheckResult {
  taskId: string;
  nopPassed: boolean;
  oraclePassed: boolean;
  nopLog: string;
  oracleLog: string;
}