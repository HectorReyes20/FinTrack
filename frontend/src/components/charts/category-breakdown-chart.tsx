"use client";

import React, { memo, useMemo } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { formatPEN, parseDecimal } from "@/lib/utils";
import { ChartTooltip } from "@/components/charts/chart-tooltip";
import { useTheme } from "@/context/theme-context";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { useIsMobile } from "@/hooks/use-is-mobile";
import type { CategoryBreakdown } from "@/types/api";

// Paletas semánticas de alto contraste entre porciones adyacentes:
// Esmeralda/Verde (#047857, #10B981, #34D399, #6EE7B7) para ingresos
// y Carmesí/Rojo (#BE123C, #E11D48, #FB7185, #FDA4AF) para gastos.
const INCOME_COLORS_LIGHT = [
  "#047857",
  "#34D399",
  "#0D9488",
  "#6EE7B7",
  "#10B981",
  "#065F46",
  "#2DD4BF",
  "#059669",
];

const INCOME_COLORS_DARK = [
  "#10B981",
  "#6EE7B7",
  "#047857",
  "#2DD4BF",
  "#34D399",
  "#0D9488",
  "#A7F3D0",
  "#059669",
];

const EXPENSE_COLORS_LIGHT = [
  "#BE123C",
  "#FB7185",
  "#881337",
  "#FDA4AF",
  "#E11D48",
  "#DB2777",
  "#F43F5E",
  "#9F1239",
];

const EXPENSE_COLORS_DARK = [
  "#E11D48",
  "#FDA4AF",
  "#9F1239",
  "#FB7185",
  "#BE123C",
  "#F472B6",
  "#F43F5E",
  "#FECDD3",
];

const MAX_ANIMATED_SLICES = 6;

interface CategoryBreakdownChartProps {
  items: CategoryBreakdown[];
  totalAmount?: string;
  totalExpense?: string;
  variant?: "expense" | "income";
}

export const CategoryBreakdownChart = memo(function CategoryBreakdownChart({
  items,
  totalAmount,
  totalExpense,
  variant = "expense",
}: CategoryBreakdownChartProps) {
  const { theme } = useTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();
  const isIncome = variant === "income";
  const resolvedTotal = totalAmount ?? totalExpense ?? "0.00";
  const totalNumeric = parseDecimal(resolvedTotal);

  const palette = useMemo(() => {
    if (isIncome) {
      return theme === "dark" ? INCOME_COLORS_DARK : INCOME_COLORS_LIGHT;
    }
    return theme === "dark" ? EXPENSE_COLORS_DARK : EXPENSE_COLORS_LIGHT;
  }, [isIncome, theme]);

  const enriched = useMemo(() => {
    return items.map((item, idx) => {
      const amount = parseDecimal(item.total_amount);
      const percentage =
        totalNumeric > 0 ? Number(((amount / totalNumeric) * 100).toFixed(1)) : 0;
      return {
        name: item.category_name,
        amount,
        rawAmount: item.total_amount,
        percentage,
        color: palette[idx % palette.length],
      };
    });
  }, [items, totalNumeric, palette]);

  const isAnimationActive =
    !prefersReducedMotion &&
    !isMobile &&
    enriched.length <= MAX_ANIMATED_SLICES;

  if (enriched.length === 0 || totalNumeric <= 0) {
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
          {isIncome
            ? "Sin ingresos registrados en este periodo"
            : "Sin gastos registrados en este periodo"}
        </p>
        <p
          className="mt-1 text-xs max-w-xs"
          style={{ color: "var(--text-secondary)" }}
        >
          {isIncome
            ? "Cuando registres ingresos, aquí verás qué porcentaje representa cada categoría sobre tus ingresos totales."
            : "Cuando registres gastos, aquí verás qué porcentaje representa cada categoría sobre tu gasto total."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
      {/* Donut Chart */}
      <div className="md:col-span-5 h-56 w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart
            title={
              isIncome
                ? "Distribución de ingresos por categoría"
                : "Distribución de gastos por categoría"
            }
            desc={
              isIncome
                ? `Gráfico circular de ingresos por categoría con un total de ${formatPEN(resolvedTotal)}`
                : `Gráfico circular de gastos por categoría con un total de ${formatPEN(resolvedTotal)}`
            }
          >
            <Pie
              data={enriched}
              dataKey="amount"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={54}
              outerRadius={80}
              paddingAngle={3}
              stroke="var(--bg-surface)"
              strokeWidth={2}
              isAnimationActive={isAnimationActive}
            >
              {enriched.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.color}
                  aria-label={`${entry.name}: ${formatPEN(entry.rawAmount)} (${entry.percentage.toFixed(1)}%)`}
                />
              ))}
            </Pie>
            <Tooltip
              wrapperStyle={{ zIndex: 20, outline: "none" }}
              content={<ChartTooltip variant="category" />}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className="text-[10px] font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            {isIncome ? "Total ingresos" : "Total gastos"}
          </span>
          <span
            className="text-xs font-bold tabular-nums mt-0.5 font-mono"
            style={{
              color: isIncome ? "var(--income-fg)" : "var(--expense-fg)",
            }}
          >
            {formatPEN(resolvedTotal)}
          </span>
        </div>
      </div>

      {/* Legend & Percentage Breakdown List */}
      <div className="md:col-span-7 flex flex-col gap-3 max-h-60 overflow-y-auto pr-1">
        {enriched.map((item) => (
          <div key={item.name} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span
                  className="font-medium truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  {item.name}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                <span
                  className="font-semibold font-mono"
                  style={{ color: "var(--text-primary)" }}
                >
                  {formatPEN(item.rawAmount)}
                </span>
                <span
                  className="w-12 text-right text-[11px] font-mono"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {item.percentage.toFixed(1)}%
                </span>
              </div>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--bg-elevated)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(3, item.percentage))}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
