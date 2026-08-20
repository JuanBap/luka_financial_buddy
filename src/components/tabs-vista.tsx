import Link from "next/link";
import { cn } from "@/lib/cn";

export function TabsVista({
  activo,
  opciones,
}: {
  activo: string;
  opciones: { value: string; label: string; href: string }[];
}) {
  return (
    <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
      {opciones.map((op) => (
        <Link
          key={op.value}
          href={op.href}
          className={cn(
            "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
            activo === op.value
              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
          )}
        >
          {op.label}
        </Link>
      ))}
    </div>
  );
}
