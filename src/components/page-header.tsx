import type { LucideIcon } from "lucide-react";

export function PageHeader({
  icon: Icon,
  tint,
  title,
  subtitle,
  children,
}: {
  icon: LucideIcon;
  tint: string;
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3.5">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${tint}1a` }}
        >
          <Icon size={22} style={{ color: tint }} />
        </div>
        <div>
          <h1 className="text-2xl font-semibold leading-tight">{title}</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">{subtitle}</p>
        </div>
      </div>
      {children && <div className="flex items-center gap-3 flex-wrap">{children}</div>}
    </div>
  );
}
