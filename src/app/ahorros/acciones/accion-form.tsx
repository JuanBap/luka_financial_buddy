"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearCompraAccion } from "@/server/inversiones";
import { getPrecioAccion } from "@/server/cotizaciones";
import { hoyISO } from "@/lib/money";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";

export function AccionForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [ticker, setTicker] = useState("");
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [precioActual, setPrecioActual] = useState<number | null>(null);
  const [errorBusqueda, setErrorBusqueda] = useState(false);

  async function buscarPrecio() {
    if (!ticker.trim()) return;
    setBuscando(true);
    setErrorBusqueda(false);
    const cotizacion = await getPrecioAccion(ticker);
    if (cotizacion) {
      setNombre(cotizacion.nombre);
      setPrecioActual(cotizacion.precio);
      if (!precio) setPrecio(String(cotizacion.precio));
    } else {
      setErrorBusqueda(true);
      setPrecioActual(null);
    }
    setBuscando(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await crearCompraAccion({
      ticker,
      nombre,
      fecha: fd.get("fecha") as string,
      cantidad: parseFloat(fd.get("cantidad") as string),
      precioCompra: parseFloat(precio),
      nota: (fd.get("nota") as string) || null,
    });
    setTicker("");
    setNombre("");
    setPrecio("");
    setPrecioActual(null);
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="ticker">Ticker</Label>
        <div className="flex gap-2">
          <Input
            id="ticker"
            value={ticker}
            onChange={(e) => setTicker(e.target.value.toUpperCase())}
            placeholder="Ej: AAPL, MSFT, NVDA"
            required
          />
          <Button type="button" variant="outline" onClick={buscarPrecio} disabled={buscando || !ticker} className="shrink-0">
            <Search size={14} className="mr-1.5" />
            {buscando ? "Buscando..." : "Buscar precio"}
          </Button>
        </div>
        {nombre && <p className="text-xs text-[var(--muted-foreground)]">{nombre}</p>}
        {precioActual !== null && (
          <p className="text-xs text-emerald-600">Precio actual: US$ {precioActual.toLocaleString("en-US")}</p>
        )}
        {errorBusqueda && (
          <p className="text-xs text-red-500">No se encontró ese ticker. Verifica que sea válido en Yahoo Finance.</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="cantidad">Cantidad de acciones</Label>
        <Input id="cantidad" name="cantidad" type="number" step="0.0001" min="0" placeholder="Ej: 10" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fecha">Fecha de compra</Label>
        <Input id="fecha" name="fecha" type="date" defaultValue={hoyISO()} required />
      </div>

      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="precio">Precio de compra por acción (en su moneda nativa)</Label>
        <Input
          id="precio"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
          type="number"
          step="0.01"
          min="0"
          placeholder="Ej: 185.40"
          required
        />
      </div>

      <div className="md:col-span-2 space-y-1.5">
        <Label htmlFor="nota">Nota (opcional)</Label>
        <Input id="nota" name="nota" placeholder="Ej: compra en Trii, DCA mensual" />
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading || !ticker || !precio}>
          {loading ? "Guardando..." : "Registrar compra"}
        </Button>
      </div>
    </form>
  );
}
