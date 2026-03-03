type PageIntroProps = {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
};

export function PageIntro({ eyebrow, title, description, actions }: PageIntroProps) {
  return (
    <section className="panel overflow-hidden p-6 md:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs uppercase tracking-[0.26em] text-graphite/45">{eyebrow}</p>
          <h3 className="mt-3 font-[var(--font-display)] text-3xl font-bold leading-tight text-graphite md:text-4xl">{title}</h3>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-graphite/70 md:text-base">{description}</p>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-3">{actions}</div> : null}
      </div>
    </section>
  );
}
