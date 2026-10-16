import { Card, CardHeader } from '@/components/ui/card';
import { ProgressBreakdown, type ProgressSegment } from '@/components/ui/progress-breakdown';
import type { LearningProgress } from '../../types';

export function LearningProgressCard({ progress }: { progress: LearningProgress }) {
  const segments: ProgressSegment[] = [
    { id: 'completed', label: 'Completed', value: progress.completed, tone: 'brand' },
    { id: 'in-progress', label: 'In progress', value: progress.inProgress, tone: 'warning' },
    { id: 'not-started', label: 'Not started', value: progress.notStarted, tone: 'neutral' },
  ];
  return (
    <Card>
      <CardHeader title="Learning Progress" className="border-b border-line" />
      <div className="p-5 pt-6">
        <ProgressBreakdown segments={segments} />
      </div>
    </Card>
  );
}
