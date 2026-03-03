type StatusPillProps = {
  label: string;
};

export function StatusPill({ label }: StatusPillProps) {
  const colors: Record<string, string> = {
    open: "bg-mint/70 text-graphite",
    needs_review: "bg-coral/15 text-coral",
    approved: "bg-slateblue/15 text-slateblue",
    rejected: "bg-graphite/10 text-graphite"
  };

  return <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${colors[label] || "bg-black/10"}`}>{label.replace("_", " ")}</span>;
}
