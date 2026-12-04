"use client";

import React, { memo, useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { parseDecimal } from "@/lib/utils";
import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { useIsMobile } from "@/hooks/use-is-mobile";
import type { Transaction } from "@/types/api";

interface CashflowChartProps {
  transactions: Transaction[];
}

interface ChartPoint {
  dateKey: string;
  label: string;
  income: number;
  expense: number;
}

const MAX_ANIMATED_BAR_POINTS = 15;
const MAX_ANIMATED_TRANSACTIONS = 25;

export const CashflowChart = memo(function CashflowChart({
  transactions,
}: CashflowChartProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();

  const data = useMemo<ChartPoint[]>(() => {
    if (!transactions.length) return [];

    const grouped = new Map<
      string,
      { income: number; expense: number; ts: number }
    >();

    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (Number.isNaN(d.getTime())) continue;
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const key = `${year}-${month}-${day}`;

      const current = grouped.get(key) || {
        income: 0,
        expense: 0,
        ts: new Date(year, d.getMonth(), d.getDate()).getTime(),
      };
      const amount = parseDecimal(tx.amount);
      if (tx.type === "income") {
        current.income = Number((current.income + amount).toFixed(2));
      } else {
        current.expense = Number((current.expense + amount).toFixed(2));
      }
      grouped.set(key, current);
    }

    const sortedKeys = Array.from(grouped.entries()).sort(
      (a, b) => a[1].ts - b[1].ts
    );

    const formatter = new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "short",
    });

    return sortedKeys.map(([key, val]) => ({
      dateKey: key,
      label: formatter.format(new Date(val.ts)),
      income: val.income,
      expense: val.expense,
    }));
  }, [transactions]);

  const isAnimationActive =
    !prefersReducedMotion &&
    !isMobile &&
    data.length <= MAX_ANIMATED_BAR_POINTS &&
    transactions.length <= MAX_ANIMATED_TRANSACTIONS;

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
          Sin movimientos en el periodo seleccionado
        </p>
        <p
          className="mt-1 text-xs max-w-xs"
          style={{ color: "var(--text-secondary)" }}
        >
          Registra un ingreso o gasto para visualizar la comparativa temporal de
          tu flujo de caja.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-end gap-4 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="inline-block size-2.5 rounded-sm"
            style={{ backgroundColor: "#10b981" }}
          />
          <span style={{ color: "var(--text-secondary)" }}>Ingresos (S/)</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block size-2.5 rounded-sm"
            style={{ backgroundColor: "#f43f5e" }}
          />
          <span style={{ color: "var(--text-secondary)" }}>Gastos (S/)</span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
            barGap={6}
            title="Comparativa de ingresos y gastos"
            desc="Gráfico de barras comparando ingresos y gastos diarios en Soles Peruanos (PEN)"
          >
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
              width={68}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
              tickFormatter={(v: number) =>
                v >= 1000 ? `S/ ${(v / 1000).toFixed(1)}k` : `S/ ${v}`
              }
            />
            <Tooltip
              cursor={{ fill: "var(--brand-accent-subtle)" }}
              wrapperStyle={{ zIndex: 20, outline: "none" }}
              content={<ChartTooltip variant="cashflow" />}
            />
            <Bar
              dataKey="income"
              name="income"
              fill="#10b981"
              radius={[6, 6, 0, 0]}
              maxBarSize={34}
              isAnimationActive={isAnimationActive}
            />
            <Bar
              dataKey="expense"
              name="expense"
              fill="#f43f5e"
              radius={[6, 6, 0, 0]}
              maxBarSize={34}
              isAnimationActive={isAnimationActive}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});
