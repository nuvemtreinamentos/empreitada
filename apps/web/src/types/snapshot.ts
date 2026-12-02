export interface SiteSnapshot {
  id: string;
  projectId: string;
  title: string;
  date: string;
  milestoneName: string;
  overallProgressPercent: number;
  progressDelta: number;
  photoUrl: string;
  observations: string;
  detectedElements: string[];
  safetyItems: string[];
  contractorNotes?: string;
  clientApproved?: boolean;
  createdAt: string;
}

export interface SnapshotComparison {
  baselineSnapshot: SiteSnapshot;
  comparisonSnapshot: SiteSnapshot;
  progressDifference: number;
  daysBetween: number;
  advancedMilestones: string[];
  summaryNotes: string;
}
