"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import {
  LayoutDashboard,
  TrendingUp,
  ShoppingCart,
  Target,
  PiggyBank,
  CreditCard,
  Receipt,
  Shield,
  Settings,
  LogOut,
} from "lucide-react";
import { cerrarSesion } from "@/server/auth";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/ingresos", label: "Ingresos", icon: TrendingUp },
  { href: "/gastos", label: "Gastos", icon: ShoppingCart },
  { href: "/presupuesto", label: "Presupuesto", icon: Target },
  { href: "/ahorros", label: "Ahorros", icon: PiggyBank },
  { href: "/deudas", label: "Deudas", icon: CreditCard },
  { href: "/recibos", label: "Recibos", icon: Receipt },
  { href: "/aportes", label: "Aportes", icon: Shield },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];

function esActivo(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(href));
}

export function Sidebar({ email }: { email?: string }) {
  const pathname = usePathname();

  return (
    <>
      {/* Sidebar de escritorio */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-full w-60 border-r border-[var(--border)] bg-[var(--card)] flex-col z-40">
        <div className="p-5 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--primary)] flex items-center justify-center shrink-0">
              <span className="text-[var(--primary-foreground)] font-bold text-sm">L</span>
            </div>
            <div>
              <p className="font-semibold text-sm text-[var(--foreground)]">Luka</p>
              <p className="text-xs text-[var(--muted-foreground)]">Financial buddy</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = esActivo(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                )}
              >
                <Icon size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--border)]">
          <p className="mb-2 truncate text-xs text-[var(--muted-foreground)]">{email}</p>
          <form action={cerrarSesion}>
            <button className="flex w-full items-center gap-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]" type="submit">
              <LogOut size={14} /> Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      {/* Barra superior móvil/tablet */}
      <header className="lg:hidden sticky top-0 z-40 bg-[var(--card)] border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5 px-4 pt-3 pb-2">
          <div className="w-7 h-7 rounded-lg bg-[var(--primary)] flex items-center justify-center shrink-0">
            <span className="text-[var(--primary-foreground)] font-bold text-xs">L</span>
          </div>
          <p className="font-semibold text-sm">Luka <span className="font-normal text-[var(--muted-foreground)]">· Financial buddy</span></p>
        </div>
        <nav className="flex gap-1 px-3 pb-2.5 overflow-x-auto [scrollbar-width:none]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = esActivo(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors shrink-0",
                  active
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] border border-[var(--border)]"
                )}
              >
                <Icon size={14} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
    </>
  );
}
