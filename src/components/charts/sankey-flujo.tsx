"use client";
import { Sankey, Tooltip, ResponsiveContainer } from "recharts";
import { formatCOP } from "@/lib/money";

export interface FlujoNodo {
  name: string;
  color: string;
}

export interface FlujoLink {
  source: number;
  target: number;
  value: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function Nodo(props: any) {
  const { x, y, width, height, payload } = props;
  const esOrigen = payload.depth === 0;
  const tx = esOrigen ? x - 8 : x + width + 8;
  const anchor = esOrigen ? "end" : "start";
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={payload.color} rx={2} />
      <text
        x={tx}
        y={y + height / 2 - 6}
        textAnchor={anchor}
        fontSize={12}
        fontWeight={500}
        fill="var(--foreground)"
      >
        {payload.name}
      </text>
      <text
        x={tx}
        y={y + height / 2 + 9}
        textAnchor={anchor}
        fontSize={11}
        fill="var(--muted-foreground)"
      >
        {formatCOP(payload.value)}
      </text>
    </g>
  );
}

function Enlace(props: any) {
  const { sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload } = props;
  const color = payload?.target?.color ?? "#64748b";
  return (
    <path
      d={`M${sourceX},${sourceY}C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={color}
      strokeOpacity={0.3}
      strokeWidth={Math.max(1, linkWidth)}
    />
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function SankeyFlujo({ nodes, links }: { nodes: FlujoNodo[]; links: FlujoLink[] }) {
  if (links.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-[var(--muted-foreground)]">
        Registra tus ingresos para ver el flujo de tu plata
      </div>
    );
  }

  const alto = Math.max(320, (nodes.length - 1) * 56);

  return (
    <div style={{ height: alto }}>
      <ResponsiveContainer width="100%" height="100%">
        <Sankey
          data={{ nodes, links }}
          node={<Nodo />}
          link={<Enlace />}
          nodeWidth={12}
          nodePadding={18}
          margin={{ top: 16, right: 180, bottom: 16, left: 110 }}
        >
          <Tooltip
            formatter={(v: unknown) => formatCOP(Number(v))}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
          />
        </Sankey>
      </ResponsiveContainer>
    </div>
  );
}
