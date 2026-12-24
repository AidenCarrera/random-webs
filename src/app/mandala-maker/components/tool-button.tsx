type ToolButtonProps = React.ComponentProps<"button"> & { label: string };

export function ToolButton({
  label,
  className = "",
  ...props
}: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl text-white/70 transition-[background-color,color,opacity,scale] hover:bg-white/10 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-30 aria-pressed:bg-cyan-400/15 aria-pressed:text-cyan-300 [&_svg]:size-4.5 ${className}`}
      {...props}
    />
  );
}
