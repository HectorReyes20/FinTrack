"use client";

import React, { memo, useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { formatPEN, parseDecimal } from "@/lib/utils";
import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { useTheme } from "@/context/theme-context";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { useIsMobile } from "@/hooks/use-is-mobile";
import type { Transaction } from "@/types/api";

interface BalanceEvolutionChartProps {
  transactions: Transaction[];
}

interface BalancePoint {
  dateKey: string;
  label: string;
  dailyDelta: number;
  balance: number;
}

const MAX_ANIMATED_POINTS = 20;

export const BalanceEvolutionChart = memo(function BalanceEvolutionChart({
  transactions,
}: BalanceEvolutionChartProps) {
  const { theme } = useTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();

  const { data, minBalance, maxBalance } = useMemo(() => {
    if (!transactions.length) {
      return { data: [] as BalancePoint[], minBalance: 0, maxBalance: 0 };
    }

    const dailyNet = new Map<string, { delta: number; ts: number }>();

    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (Number.isNaN(d.getTime())) continue;
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const key = `${year}-${month}-${day}`;

      const current = dailyNet.get(key) || {
        delta: 0,
        ts: new Date(year, d.getMonth(), d.getDate()).getTime(),
      };
      const amount = parseDecimal(tx.amount);
      current.delta = Number(
        (current.delta + (tx.type === "income" ? amount : -amount)).toFixed(2)
      );
      dailyNet.set(key, current);
    }

    const sortedDays = Array.from(dailyNet.entries()).sort(
      (a, b) => a[1].ts - b[1].ts
    );

    const formatter = new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "short",
    });

    let running = 0;
    let minVal = Infinity;
    let maxVal = -Infinity;

    const points: BalancePoint[] = sortedDays.map(([key, val]) => {
      running = Number((running + val.delta).toFixed(2));
      if (running < minVal) minVal = running;
      if (running > maxVal) maxVal = running;
      return {
        dateKey: key,
        label: formatter.format(new Date(val.ts)),
        dailyDelta: val.delta,
        balance: running,
      };
    });

    return {
      data: points,
      minBalance: Number.isFinite(minVal) ? minVal : 0,
      maxBalance: Number.isFinite(maxVal) ? maxVal : 0,
    };
  }, [transactions]);

  const isAnimationActive =
    !prefersReducedMotion && !isMobile && data.length <= MAX_ANIMATED_POINTS;

  const lineStroke = theme === "dark" ? "#2dd4bf" : "#0f766e";

  if (data.length === 0) {
    return (
      <div
        className="flex h-64 flex-col items-center justify-center rounded-xl text-center p-6"
        style={{
          backgroundColor: "var(--bg-elevated)",
          border: "1px dashed var(--border-strong)",
        }}
      >
        <p
          className="text-xs font-semibold"
          style={{ color: "var(--text-primary)" }}
        >
          Sin datos suficientes para trazar la evolución del balance
        </p>
        <p
          className="mt-1 text-xs max-w-xs"
          style={{ color: "var(--text-secondary)" }}
        >
          Registra ingresos o gastos en este rango de fechas para observar la
          trayectoria acumulada de tu saldo.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-0.5 w-4 rounded-full"
            style={{ backgroundColor: lineStroke }}
            aria-hidden="true"
          />
          <span style={{ color: "var(--text-secondary)" }}>
            Saldo neto acumulado (PEN)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-[11px]">
          <span style={{ color: "var(--text-muted)" }}>
            Mín:{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {formatPEN(minBalance)}
            </strong>
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            Máx:{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {formatPEN(maxBalance)}
            </strong>
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
            title="Evolución del balance acumulado"
            desc="Gráfico de línea que muestra la trayectoria del saldo acumulado en Soles Peruanos (PEN) a lo largo del tiempo"
          >
            <defs>
              <linearGradient id="balanceAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={lineStroke} stopOpacity={0.22} />
                <stop offset="95%" stopColor={lineStroke} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border-subtle)"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={72}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
              tickFormatter={(v: number) =>
                Math.abs(v) >= 1000
                  ? `S/ ${(v / 1000).toFixed(1)}k`
                  : `S/ ${v}`
              }
            />
            <ReferenceLine
              y={0}
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
            />
            <Tooltip
              wrapperStyle={{ zIndex: 20, outline: "none" }}
              content={<ChartTooltip variant="balance" />}
            />
            <Area
              type="monotone"
              dataKey="balance"
              name="Saldo acumulado"
              stroke={lineStroke}
              strokeWidth={2.5}
              fill="url(#balanceAreaGradient)"
              dot={{ r: 3, fill: lineStroke, strokeWidth: 0 }}
              activeDot={{
                r: 5,
                fill: lineStroke,
                stroke: "var(--bg-surface)",
                strokeWidth: 2,
              }}
              isAnimationActive={isAnimationActive}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});
