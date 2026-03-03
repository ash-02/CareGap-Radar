type MiniBarChartProps = {
  title: string;
  points: Array<{ date: string; count: number }>;
};

export function MiniBarChart({ title, points }: MiniBarChartProps) {
  const max = Math.max(...points.map((point) => point.count), 1);

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">{title}</p>
        <span className="text-xs text-graphite/45">{points.length} days</span>
      </div>
      <div className="mt-5 flex h-36 items-end gap-2">
        {points.map((point) => (
          <div key={point.date} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <div
              className="w-full rounded-t-2xl bg-gradient-to-t from-coral to-slateblue/80"
              style={{ height: `${Math.max(10, (point.count / max) * 100)}%` }}
              title={`${point.date}: ${point.count}`}
            />
            <span className="text-[10px] uppercase tracking-[0.14em] text-graphite/40">{point.date.slice(5)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
