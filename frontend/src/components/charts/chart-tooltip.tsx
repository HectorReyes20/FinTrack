"use client";

import React, { memo } from "react";
import { formatPEN } from "@/lib/utils";

export interface ChartTooltipPayloadItem {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
  payload?: {
    color?: string;
    percentage?: number;
    rawAmount?: string;
    name?: string;
    dailyDelta?: number;
    balance?: number;
  };
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string | number;
  variant?: "category" | "cashflow" | "balance";
}

export const ChartTooltip = memo(function ChartTooltip({
  active,
  payload,
  label,
  variant = "cashflow",
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  if (variant === "category") {
    const entry = payload[0];
    const sliceColor = entry.payload?.color || entry.color || "var(--brand-accent)";
    const categoryName = String(entry.payload?.name ?? entry.name ?? "");
    const formattedAmount = formatPEN(entry.payload?.rawAmount ?? entry.value);
    const percentage = entry.payload?.percentage;

    return (
      <div
        className="surface-popover rounded-xl px-3.5 py-2.5 text-xs min-w-[168px]"
        role="status"
      >
        <div className="flex items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: sliceColor }}
            aria-hidden="true"
          />
          <span
            className="font-semibold truncate"
            style={{ color: "var(--text-primary)" }}
          >
            {categoryName}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-4 tabular-nums">
          <span
            className="font-mono font-bold text-xs"
            style={{ color: "var(--text-primary)" }}
          >
            {formattedAmount}
          </span>
          {typeof percentage === "number" ? (
            <span
              className="font-mono text-[11px] font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              {percentage.toFixed(1)}%
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  if (variant === "balance") {
    const entry = payload[0];
    const balanceVal =
      typeof entry.payload?.balance === "number"
        ? entry.payload.balance
        : Number(entry.value ?? 0);
    const dailyDelta =
      typeof entry.payload?.dailyDelta === "number"
        ? entry.payload.dailyDelta
        : null;

    return (
      <div
        className="surface-popover rounded-xl px-3.5 py-2.5 text-xs min-w-[184px]"
        role="status"
      >
        {label !== undefined && label !== "" ? (
          <p
            className="mb-2 border-b pb-1.5 text-[11px] font-semibold"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {String(label)}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-4">
            <span style={{ color: "var(--text-secondary)" }}>
              Saldo acumulado
            </span>
            <span
              className="font-mono font-bold tabular-nums"
              style={{
                color:
                  balanceVal < 0 ? "var(--expense-fg)" : "var(--text-primary)",
              }}
            >
              {formatPEN(balanceVal)}
            </span>
          </div>

          {dailyDelta !== null ? (
            <div className="flex items-center justify-between gap-4">
              <span style={{ color: "var(--text-secondary)" }}>
                Variación del día
              </span>
              <span
                className="font-mono font-semibold tabular-nums"
                style={{
                  color:
                    dailyDelta >= 0 ? "var(--income-fg)" : "var(--expense-fg)",
                }}
              >
                {dailyDelta >= 0 ? "+" : ""}
                {formatPEN(dailyDelta)}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className="surface-popover rounded-xl px-3.5 py-2.5 text-xs min-w-[172px]"
      role="status"
    >
      {label !== undefined && label !== "" ? (
        <p
          className="mb-2 border-b pb-1.5 text-[11px] font-semibold"
          style={{
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          {String(label)}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        {payload.map((entry, idx) => {
          const isIncome = entry.dataKey === "income" || entry.name === "income";
          const seriesLabel = isIncome
            ? "Ingresos"
            : entry.dataKey === "expense" || entry.name === "expense"
            ? "Gastos"
            : String(entry.name ?? "");
          const dotColor = entry.color || (isIncome ? "#10b981" : "#f43f5e");

          return (
            <div
              key={`${String(entry.dataKey ?? entry.name ?? idx)}-${idx}`}
              className="flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-sm"
                  style={{ backgroundColor: dotColor }}
                  aria-hidden="true"
                />
                <span
                  className="font-medium"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {seriesLabel}
                </span>
              </div>
              <span
                className="font-mono font-semibold tabular-nums"
                style={{ color: "var(--text-primary)" }}
              >
                {formatPEN(entry.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});
