import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { inicioSemana, semanaVecina, semanaLabel } from "@/lib/semana";

export function SemanaNav({ semana, basePath }: { semana: string; basePath: string }) {
  const esActual = semana === inicioSemana();
  const sep = basePath.includes("?") ? "&" : "?";

  return (
    <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
      <Link
        href={`${basePath}${sep}semana=${semanaVecina(semana, -1)}`}
        className="p-1.5 rounded-md hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
        aria-label="Semana anterior"
      >
        <ChevronLeft size={16} />
      </Link>
      <span className="text-sm font-medium px-2 min-w-[110px] text-center">
        {semanaLabel(semana)}
        {esActual && <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-green-500 align-middle" />}
      </span>
      <Link
        href={esActual ? "#" : `${basePath}${sep}semana=${semanaVecina(semana, 1)}`}
        aria-label="Semana siguiente"
        className={`p-1.5 rounded-md transition-colors ${
          esActual
            ? "text-[var(--border)] pointer-events-none"
            : "hover:bg-[var(--muted)] text-[var(--muted-foreground)]"
        }`}
      >
        <ChevronRight size={16} />
      </Link>
    </div>
  );
}
