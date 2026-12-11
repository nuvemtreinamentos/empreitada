import { MilestoneItem } from '../components/OnboardingWizard';

/**
 * Calculates the real executed physical progress of a project,
 * strictly derived from the stages/milestones confirmed by the user.
 * 
 * Rules:
 * - 'completed': 100%
 * - 'pending': 0%
 * - 'in_progress': user-provided progressPercent, or 0%
 * - unconfirmed / without status: 0%
 * 
 * Weighted by milestone weight over total weight.
 * This guarantees the overall physical progress strictly reflects actual execution
 * and never calendar/temporal elapsed days.
 */
export function calculateExecutedProgress(
  milestones?: MilestoneItem[],
  fallbackProgress: number = 0
): number {
  if (!milestones || milestones.length === 0) {
    return Number(Math.max(0, Math.min(100, fallbackProgress || 0)).toFixed(1));
  }

  const totalWeight = milestones.reduce((acc, m) => acc + Math.max(0, Number(m.weight) || 0), 0);
  if (!totalWeight) return 0;

  const executedSum = milestones.reduce((acc, m) => {
    let pct = 0;
    if (m.status === 'completed') {
      pct = 100;
    } else if (m.status === 'pending') {
      pct = 0;
    } else if (m.status === 'in_progress') {
      pct = Number(m.progressPercent) || 0;
    } else if (m.progressPercent !== undefined && m.progressPercent > 0) {
      pct = Number(m.progressPercent);
    } else {
      pct = 0;
    }
    return acc + pct * (Math.max(0, Number(m.weight) || 0) / totalWeight);
  }, 0);

  return Number(Math.max(0, Math.min(100, executedSum)).toFixed(1));
}
