"use client";

import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { Scales } from "@phosphor-icons/react/dist/ssr/Scales";
import { ChartPieSlice } from "@phosphor-icons/react/dist/ssr/ChartPieSlice";
import { ChartLineUp } from "@phosphor-icons/react/dist/ssr/ChartLineUp";
import { reportService } from "@/services/report-service";
import { transactionService } from "@/services/transaction-service";
import { PeriodSelector } from "@/components/ui/period-selector";
import {
  DonutChartSkeleton,
  LineChartSkeleton,
} from "@/components/charts/chart-skeleton";
import { DeferredChartSlot } from "@/components/charts/deferred-chart-slot";
import {
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from "@/components/ui/state-blocks";
import { useDefaultPeriod } from "@/context/theme-context";
import {
  formatPEN,
  getDateRangeFromPreset,
  parseDecimal,
  toDateInputValue,
} from "@/lib/utils";
import { ApiError } from "@/lib/api-client";
import type {
  CategoryBreakdown,
  DateRangePreset,
  ReportSummary,
  Transaction,
} from "@/types/api";

const BalanceEvolutionChart = dynamic(
  () =>
    import("@/components/charts/balance-evolution-chart").then(
      (mod) => mod.BalanceEvolutionChart
    ),
  {
    ssr: false,
    loading: () => <LineChartSkeleton />,
  }
);

const CategoryBreakdownChart = dynamic(
  () =>
    import("@/components/charts/category-breakdown-chart").then(
      (mod) => mod.CategoryBreakdownChart
    ),
  {
    ssr: false,
    loading: () => <DonutChartSkeleton />,
  }
);

interface TopCategoriesTableProps {
  variant: "expense" | "income";
  items: CategoryBreakdown[];
  totalAmount: number;
  totalIncome?: number;
}

const TopCategoriesTable = memo(function TopCategoriesTable({
  variant,
  items,
  totalAmount,
  totalIncome,
}: TopCategoriesTableProps) {
  const isIncome = variant === "income";
  const topFive = useMemo(() => items.slice(0, 5), [items]);

  if (topFive.length === 0) {
    return (
      <EmptyState
        icon={<ChartPieSlice size={22} weight="duotone" />}
        title={
          isIncome
            ? "Sin ingresos registrados en este periodo"
            : "Sin gastos registrados en este periodo"
        }
        description={
          isIncome
            ? "Cuando registres ingresos, aquí aparecerán las 5 categorías que más aportaron."
            : "Cuando registres gastos, aquí aparecerán las 5 categorías con mayor impacto."
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr
            className="border-b text-[11px] font-semibold"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            <th className="py-3 pr-3">#</th>
            <th className="py-3 px-3">Categoría</th>
            <th className="py-3 px-3 text-right">
              {isIncome ? "Ingreso acumulado" : "Gasto acumulado"}
            </th>
            <th className="py-3 px-3 text-right">
              {isIncome ? "% del ingreso" : "% del gasto"}
            </th>
            {!isIncome ? (
              <th className="py-3 pl-3 text-right">% s/ ingresos</th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y text-xs">
          {topFive.map((item, idx) => {
            const amount = parseDecimal(item.total_amount);
            const pctOfOwnTotal =
              totalAmount > 0 ? ((amount / totalAmount) * 100).toFixed(1) : "0.0";
            const pctOfIncome =
              !isIncome && totalIncome && totalIncome > 0
                ? ((amount / totalIncome) * 100).toFixed(1)
                : null;

            return (
              <tr key={item.category_name}>
                <td
                  className="py-3.5 pr-3 font-mono text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {String(idx + 1).padStart(2, "0")}
                </td>
                <td
                  className="py-3.5 px-3 font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {item.category_name}
                </td>
                <td
                  className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap"
                  style={{
                    color: isIncome ? "var(--income-fg)" : "var(--expense-fg)",
                  }}
                >
                  {formatPEN(item.total_amount)}
                </td>
                <td
                  className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap"
                  style={{ color: "var(--text-primary)" }}
                >
                  {pctOfOwnTotal}%
                </td>
                {!isIncome ? (
                  <td
                    className="py-3.5 pl-3 text-right font-mono tabular-nums whitespace-nowrap"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {pctOfIncome !== null ? `${pctOfIncome}%` : "N/A"}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});

export default function ReportsPage() {
  const defaultPeriod = useDefaultPeriod();

  const [preset, setPreset] = useState<DateRangePreset>(defaultPeriod);
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toDateInputValue());

  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const dateRange = useMemo(
    () => getDateRangeFromPreset(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryRes, txRes] = await Promise.all([
        reportService.getSummary({
          start_date: dateRange.start_date,
          end_date: dateRange.end_date,
        }),
        transactionService.list({
          start_date: dateRange.start_date,
          end_date: dateRange.end_date,
        }),
      ]);
      setSummary(summaryRes);
      setTransactions(txRes);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo obtener el reporte financiero.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [dateRange.start_date, dateRange.end_date]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const { totalIncome, totalExpense, balance, expenseRatio } = useMemo(() => {
    const income = parseDecimal(summary?.total_income);
    const expense = parseDecimal(summary?.total_expense);
    const net = parseDecimal(summary?.balance);
    const ratio = income > 0 ? ((expense / income) * 100).toFixed(1) : null;
    return {
      totalIncome: income,
      totalExpense: expense,
      balance: net,
      expenseRatio: ratio,
    };
  }, [summary]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Period Filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Reportes y analítica avanzada
          </h1>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--text-secondary)" }}
          >
            Trayectoria del saldo acumulado y ranking de categorías ·{" "}
            {dateRange.label}
          </p>
        </div>

        <PeriodSelector
          preset={preset}
          onPresetChange={setPreset}
          customStart={customStart}
          customEnd={customEnd}
          onCustomStartChange={setCustomStart}
          onCustomEndChange={setCustomEnd}
        />
      </div>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void loadReports()} />
      ) : null}

      {/* Consolidated Summary KPIs */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                Ingresos del periodo
              </span>
              <ArrowDownLeft
                size={16}
                weight="bold"
                style={{ color: "var(--income-fg)" }}
              />
            </div>
            <p
              className="mt-2.5 text-xl font-bold font-mono tabular-nums"
              style={{ color: "var(--income-fg)" }}
            >
              {formatPEN(summary?.total_income)}
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                Gastos del periodo
              </span>
              <ArrowUpRight
                size={16}
                weight="bold"
                style={{ color: "var(--expense-fg)" }}
              />
            </div>
            <p
              className="mt-2.5 text-xl font-bold font-mono tabular-nums"
              style={{ color: "var(--expense-fg)" }}
            >
              {formatPEN(summary?.total_expense)}
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                Balance neto
              </span>
              <Scales
                size={16}
                weight="duotone"
                style={{ color: "var(--brand-accent)" }}
              />
            </div>
            <p
              className="mt-2.5 text-xl font-bold font-mono tabular-nums"
              style={{
                color:
                  balance < 0 ? "var(--expense-fg)" : "var(--text-primary)",
              }}
            >
              {formatPEN(summary?.balance)}
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                Ratio Gasto / Ingreso
              </span>
              <ChartPieSlice
                size={16}
                weight="duotone"
                style={{ color: "var(--brand-accent)" }}
              />
            </div>
            <p
              className="mt-2.5 text-xl font-bold font-mono tabular-nums"
              style={{ color: "var(--text-primary)" }}
            >
              {expenseRatio !== null ? `${expenseRatio}%` : "N/A"}
            </p>
          </div>
        </div>
      )}

      {/* 1. Evolución del Balance (Gráfico de Línea / Área acumulada) */}
      {isLoading ? (
        <div className="surface-card rounded-2xl p-5 sm:p-6">
          <LineChartSkeleton />
        </div>
      ) : summary ? (
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span
              className="flex size-7 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--brand-accent-subtle)",
                color: "var(--brand-accent)",
              }}
            >
              <ChartLineUp size={15} weight="duotone" />
            </span>
            <div>
              <h2
                className="text-sm font-semibold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Evolución del balance
              </h2>
              <p
                className="mt-0.5 text-xs"
                style={{ color: "var(--text-secondary)" }}
              >
                Crecimiento y variación acumulada del saldo a lo largo del periodo
              </p>
            </div>
          </div>
          <DeferredChartSlot
            fallback={<LineChartSkeleton />}
            minHeightClass="min-h-64"
          >
            <BalanceEvolutionChart transactions={transactions} />
          </DeferredChartSlot>
        </section>
      ) : null}

      {/* 2. Desglose Comparativo: Gastos e Ingresos por Categoría */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-card rounded-2xl p-5 sm:p-6">
            <DonutChartSkeleton />
          </div>
          <div className="surface-card rounded-2xl p-5 sm:p-6">
            <DonutChartSkeleton />
          </div>
        </div>
      ) : summary ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span
                className="flex size-7 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: "var(--expense-bg)",
                  color: "var(--expense-fg)",
                }}
              >
                <ArrowUpRight size={15} weight="bold" />
              </span>
              <div>
                <h2
                  className="text-sm font-semibold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  Desglose de gastos por categoría
                </h2>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Participación porcentual sobre el gasto total del periodo
                </p>
              </div>
            </div>
            <DeferredChartSlot
              fallback={<DonutChartSkeleton />}
              minHeightClass="min-h-56"
            >
              <CategoryBreakdownChart
                variant="expense"
                items={summary.expenses_by_category}
                totalAmount={summary.total_expense}
              />
            </DeferredChartSlot>
          </section>

          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span
                className="flex size-7 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: "var(--income-bg)",
                  color: "var(--income-fg)",
                }}
              >
                <ArrowDownLeft size={15} weight="bold" />
              </span>
              <div>
                <h2
                  className="text-sm font-semibold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  Desglose de ingresos por categoría
                </h2>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Participación porcentual sobre el ingreso total del periodo
                </p>
              </div>
            </div>
            <DeferredChartSlot
              fallback={<DonutChartSkeleton />}
              minHeightClass="min-h-56"
            >
              <CategoryBreakdownChart
                variant="income"
                items={summary.incomes_by_category}
                totalAmount={summary.total_income}
              />
            </DeferredChartSlot>
          </section>
        </div>
      ) : null}

      {/* 3. Tablas Top 5 Categorías con Mayor Gasto y Top 5 con Mayor Ingreso */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2
                className="text-sm font-semibold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Top 5 categorías con mayor gasto
              </h2>
              <p
                className="mt-0.5 text-xs"
                style={{ color: "var(--text-secondary)" }}
              >
                Categorías que concentran el mayor egreso en el periodo
              </p>
            </div>
          </div>

          {isLoading ? (
            <SkeletonBlock className="h-44" />
          ) : (
            <TopCategoriesTable
              variant="expense"
              items={summary?.expenses_by_category || []}
              totalAmount={totalExpense}
              totalIncome={totalIncome}
            />
          )}
        </section>

        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2
                className="text-sm font-semibold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Top 5 categorías con mayor ingreso
              </h2>
              <p
                className="mt-0.5 text-xs"
                style={{ color: "var(--text-secondary)" }}
              >
                Principales fuentes de ingreso registradas en el periodo
              </p>
            </div>
          </div>

          {isLoading ? (
            <SkeletonBlock className="h-44" />
          ) : (
            <TopCategoriesTable
              variant="income"
              items={summary?.incomes_by_category || []}
              totalAmount={totalIncome}
            />
          )}
        </section>
      </div>
    </div>
  );
}
