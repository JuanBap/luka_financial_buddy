import { TabsVista } from "@/components/tabs-vista";

export function AhorrosTabs({ activo }: { activo: "resumen" | "cuentas" | "dolares" | "acciones" }) {
  return (
    <TabsVista
      activo={activo}
      opciones={[
        { value: "resumen", label: "Resumen", href: "/ahorros" },
        { value: "cuentas", label: "Cuentas", href: "/ahorros/cuentas" },
        { value: "dolares", label: "Dólares", href: "/ahorros/dolares" },
        { value: "acciones", label: "Acciones", href: "/ahorros/acciones" },
      ]}
    />
  );
}
