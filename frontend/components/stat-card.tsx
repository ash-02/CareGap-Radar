type StatCardProps = {
  label: string;
  value: string | number;
  helper?: string;
  tone?: "default" | "accent" | "quiet";
};

export function StatCard({ label, value, helper, tone = "default" }: StatCardProps) {
  const renderedValue = String(value);
  const valueClass = renderedValue.length > 24 ? "text-lg leading-7" : renderedValue.length > 14 ? "text-2xl" : "text-3xl";
  const toneClass =
    tone === "accent"
      ? "bg-graphite text-sand"
      : tone === "quiet"
      ? "bg-white/65 text-graphite"
        : "bg-gradient-to-br from-white via-white/90 to-mint/20 text-graphite";

  return (
    <div className={`panel p-5 ${toneClass}`}>
      <p className={`text-xs uppercase tracking-[0.2em] ${tone === "accent" ? "text-sand/55" : "text-graphite/45"}`}>{label}</p>
      <p className={`mt-3 font-semibold ${valueClass}`}>{renderedValue}</p>
      {helper ? <p className={`mt-2 text-sm ${tone === "accent" ? "text-sand/70" : "text-graphite/60"}`}>{helper}</p> : null}
    </div>
  );
}
