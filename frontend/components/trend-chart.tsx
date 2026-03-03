type TrendPoint = {
  date: string;
  value: number;
};

type TrendChartProps = {
  title: string;
  points: TrendPoint[];
};

export function TrendChart({ title, points }: TrendChartProps) {
  if (!points.length) {
    return (
      <div className="panel p-5">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-3 text-sm text-graphite/60">No points available.</p>
      </div>
    );
  }

  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const polyline = points
    .map((point, index) => {
      const x = (index / Math.max(points.length - 1, 1)) * 100;
      const y = 100 - ((point.value - min) / range) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/70">{title}</p>
        <p className="text-xs text-graphite/50">{points.length} days</p>
      </div>
      <svg viewBox="0 0 100 100" className="mt-4 h-40 w-full overflow-visible">
        <polyline fill="none" stroke="#496a81" strokeWidth="3" points={polyline} />
      </svg>
      <div className="mt-2 flex justify-between text-xs text-graphite/50">
        <span>{points[0]?.date}</span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  );
}
