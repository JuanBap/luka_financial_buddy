import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { periodoActual, periodoLabel } from "@/lib/money";

function periodoVecino(periodo: string, delta: number): string {
  const [anio, mes] = periodo.split("-").map(Number);
  const d = new Date(anio, mes - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function PeriodoNav({ periodo, basePath, permitirFuturo = false }: { periodo: string; basePath: string; permitirFuturo?: boolean }) {
  const esActual = periodo === periodoActual();
  const sep = basePath.includes("?") ? "&" : "?";

  return (
    <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
      <Link
        href={`${basePath}${sep}periodo=${periodoVecino(periodo, -1)}`}
        className="p-1.5 rounded-md hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
        aria-label="Mes anterior"
      >
        <ChevronLeft size={16} />
      </Link>
      <span className="text-sm font-medium px-2 min-w-[86px] text-center">
        {periodoLabel(periodo)}
        {esActual && <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-green-500 align-middle" />}
      </span>
      <Link
        href={esActual && !permitirFuturo ? "#" : `${basePath}${sep}periodo=${periodoVecino(periodo, 1)}`}
        aria-label="Mes siguiente"
        className={`p-1.5 rounded-md transition-colors ${
          esActual && !permitirFuturo
            ? "text-[var(--border)] pointer-events-none"
            : "hover:bg-[var(--muted)] text-[var(--muted-foreground)]"
        }`}
      >
        <ChevronRight size={16} />
      </Link>
    </div>
  );
}
