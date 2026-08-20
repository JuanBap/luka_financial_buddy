"use client";

import { Button } from "@/components/ui/button";
import { Trash2, X } from "lucide-react";

export function ConfirmDeleteDialog({ open, title = "¿Estás seguro de que deseas eliminar esto?", description = "Esta acción no se puede deshacer.", loading = false, confirmLabel = "Sí, eliminar", loadingLabel = "Eliminando...", onClose, onConfirm }: { open: boolean; title?: string; description?: string; loading?: boolean; confirmLabel?: string; loadingLabel?: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  if (!open) return null;

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-delete-title"><div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl"><div className="flex items-start justify-between gap-4"><div className="flex gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-500"><Trash2 size={16} /></div><div><h2 id="confirm-delete-title" className="font-semibold">{title}</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">{description}</p></div></div><Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Cerrar" onClick={onClose}><X size={16} /></Button></div><div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" disabled={loading} onClick={onClose}>No, conservar</Button><Button type="button" disabled={loading} className="bg-red-600 text-white hover:bg-red-700" onClick={onConfirm}>{loading ? loadingLabel : confirmLabel}</Button></div></div></div>;
}
