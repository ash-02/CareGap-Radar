type JsonViewerProps = {
  data: unknown;
  heightClass?: string;
  compact?: boolean;
};

export function JsonViewer({ data, heightClass = "max-h-80", compact = false }: JsonViewerProps) {
  return (
    <pre
      className={`max-w-full overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-graphite p-4 font-mono text-sand ${compact ? "text-[11px] leading-5" : "text-xs leading-6"} ${heightClass}`}
    >
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
