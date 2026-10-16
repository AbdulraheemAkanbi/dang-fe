import { AreaTrendChart } from '@/components/charts/area-trend-chart';
import { Card, CardHeader } from '@/components/ui/card';
import type { EnrollmentPoint } from '../../types';

export function EnrollmentTrendCard({ data }: { data: readonly EnrollmentPoint[] }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader title="Enrollment Trend" className="border-b border-line" />
      <div className="px-3 pb-4 pt-5">
        <AreaTrendChart
          seriesLabel="Enrollments"
          data={data.map((d) => ({ label: d.month, value: d.enrollments }))}
          yTicks={[0, 2500, 5000, 7500, 10000]}
        />
      </div>
    </Card>
  );
}
