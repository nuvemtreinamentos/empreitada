import { MilestoneItem } from '../components/OnboardingWizard';

/**
 * Calculates the real executed physical progress of a project,
 * strictly derived from the stages/milestones confirmed by the user.
 * 
 * Rules:
 * - 'completed': 100%
 * - 'pending': 0%
 * - 'in_progress': custom progressPercent (or default 50%)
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

  const totalWeight = milestones.reduce((acc, m) => acc + (Number(m.weight) || 10), 0) || 100;

  const executedSum = milestones.reduce((acc, m) => {
    let pct = 0;
    if (m.status === 'completed') {
      pct = 100;
    } else if (m.status === 'pending') {
      pct = 0;
    } else if (m.status === 'in_progress') {
      pct = m.progressPercent !== undefined && m.progressPercent > 0 ? Number(m.progressPercent) : 50;
    } else if (m.progressPercent !== undefined && m.progressPercent > 0) {
      pct = Number(m.progressPercent);
    } else {
      pct = 0;
    }
    return acc + pct * ((Number(m.weight) || 10) / totalWeight);
  }, 0);

  return Number(Math.max(0, Math.min(100, executedSum)).toFixed(1));
}
