type PanelProps = {
  title: string;
  className: string;
  children: React.ReactNode;
};

export function Panel({ title, className, children }: PanelProps) {
  return (
    <section
      className={`flex flex-col gap-4 rounded-2xl bg-[#162033] p-5 ${className}`}
    >
      <h2 className="font-medium text-slate-400">{title}</h2>
      {children}
    </section>
  );
}
