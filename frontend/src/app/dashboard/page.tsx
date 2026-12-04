"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { Scales } from "@phosphor-icons/react/dist/ssr/Scales";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowsLeftRight } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { reportService } from "@/services/report-service";
import { transactionService } from "@/services/transaction-service";
import { categoryService } from "@/services/category-service";
import { PeriodSelector } from "@/components/ui/period-selector";
import {
  BarChartSkeleton,
  DonutChartSkeleton,
} from "@/components/charts/chart-skeleton";
import { DeferredChartSlot } from "@/components/charts/deferred-chart-slot";
import { RecentTransactionsTable } from "@/components/transactions/recent-transactions-table";
import {
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from "@/components/ui/state-blocks";
import { useToast } from "@/components/ui/toast";
import { useDefaultPeriod } from "@/context/theme-context";
import {
  formatPEN,
  getDateRangeFromPreset,
  parseDecimal,
  toDateInputValue,
} from "@/lib/utils";
import { ApiError } from "@/lib/api-client";
import type {
  Category,
  DateRangePreset,
  ReportSummary,
  Transaction,
  TransactionCreate,
} from "@/types/api";

const CashflowChart = dynamic(
  () =>
    import("@/components/charts/cashflow-chart").then(
      (mod) => mod.CashflowChart
    ),
  {
    ssr: false,
    loading: () => <BarChartSkeleton />,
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

const TransactionModal = dynamic(
  () =>
    import("@/components/transactions/transaction-modal").then(
      (mod) => mod.TransactionModal
    ),
  {
    ssr: false,
  }
);

export default function DashboardOverviewPage() {
  const defaultPeriod = useDefaultPeriod();
  const { notify } = useToast();

  const [preset, setPreset] = useState<DateRangePreset>(defaultPeriod);
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toDateInputValue());

  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const kpiContainerRef = useRef<HTMLDivElement>(null);

  const dateRange = useMemo(
    () => getDateRangeFromPreset(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetching paralelo para evitar waterfalls (vercel-react-best-practices: async-parallel)
      const [summaryRes, txRes, catRes] = await Promise.all([
        reportService.getSummary({
          start_date: dateRange.start_date,
          end_date: dateRange.end_date,
        }),
        transactionService.list({
          start_date: dateRange.start_date,
          end_date: dateRange.end_date,
        }),
        categoryService.list(),
      ]);

      setSummary(summaryRes);
      setTransactions(txRes);
      setCategories(catRes);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo cargar la información del dashboard.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [dateRange.start_date, dateRange.end_date]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  // Animación de entrada controlada con GSAP cargado en diferido (solo en >= 768px y respetando prefers-reduced-motion)
  useEffect(() => {
    if (isLoading || !summary || !kpiContainerRef.current) return;
    if (window.innerWidth < 768) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    let cancelled = false;
    let revertCtx: (() => void) | undefined;

    void import("gsap").then(({ gsap }) => {
      if (cancelled || !kpiContainerRef.current) return;
      const ctx = gsap.context(() => {
        gsap.fromTo(
          ".kpi-metric-tile",
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.05,
            ease: "power2.out",
            clearProps: "all",
          }
        );
      }, kpiContainerRef);
      revertCtx = () => ctx.revert();
    });

    return () => {
      cancelled = true;
      revertCtx?.();
    };
  }, [isLoading, summary]);

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categories]);

  const handleCreateTransaction = async (payload: TransactionCreate) => {
    try {
      await transactionService.create(payload);
      notify({
        title: "Transacción registrada",
        description: `Se registró el ${
          payload.type === "income" ? "ingreso" : "gasto"
        } por ${formatPEN(payload.amount)}.`,
        variant: "success",
      });
      await loadDashboardData();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar la transacción.";
      notify({
        title: "Error al guardar",
        description: msg,
        variant: "error",
      });
      throw err;
    }
  };

  const handleQuickCreateCategory = async (name: string): Promise<Category> => {
    const created = await categoryService.create({ name });
    setCategories((prev) => [...prev, created]);
    notify({
      title: "Categoría creada",
      description: `Se añadió la categoría "${created.name}".`,
      variant: "success",
    });
    return created;
  };

  const totalIncomeNum = parseDecimal(summary?.total_income);
  const totalExpenseNum = parseDecimal(summary?.total_expense);
  const balanceNum = parseDecimal(summary?.balance);

  const incomeTxCount = useMemo(
    () => transactions.filter((tx) => tx.type === "income").length,
    [transactions]
  );

  // Tasa de retención/ahorro real (solo cuando existen ingresos reales > 0)
  const netRateText = useMemo(
    () =>
      totalIncomeNum > 0
        ? `${(
            ((totalIncomeNum - totalExpenseNum) / totalIncomeNum) *
            100
          ).toFixed(1)}% de margen neto en el periodo`
        : "Sin ingresos computados en este rango",
    [totalIncomeNum, totalExpenseNum]
  );

  const recentTransactions = useMemo(
    () => transactions.slice(0, 6),
    [transactions]
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Top Action & Filter Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Resumen financiero
          </h1>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--text-secondary)" }}
          >
            Consolidado contable · {dateRange.label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PeriodSelector
            preset={preset}
            onPresetChange={setPreset}
            customStart={customStart}
            customEnd={customEnd}
            onCustomStartChange={setCustomStart}
            onCustomEndChange={setCustomEnd}
          />
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn-tactile inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            style={{
              backgroundColor: "var(--brand-primary)",
              color: "var(--brand-primary-fg)",
            }}
          >
            <Plus size={15} weight="bold" />
            <span>Nuevo movimiento</span>
          </button>
        </div>
      </div>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void loadDashboardData()} />
      ) : null}

      {/* 1. Tres Indicadores Principales (KPIs) */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
      ) : (
        <div
          ref={kpiContainerRef}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {/* Total Ingresos */}
          <div className="kpi-metric-tile surface-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                Total de ingresos
              </span>
              <span
                className="flex size-8 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "var(--income-bg)",
                  color: "var(--income-fg)",
                }}
              >
                <ArrowDownLeft size={17} weight="bold" />
              </span>
            </div>
            <div className="mt-3">
              <p
                className="text-2xl font-bold tracking-tight tabular-nums font-mono"
                style={{ color: "var(--text-primary)" }}
              >
                {formatPEN(summary?.total_income)}
              </p>
              <p
                className="mt-1.5 text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                {incomeTxCount} movimientos de ingreso en el periodo
              </p>
            </div>
          </div>

          {/* Total Gastos */}
          <div className="kpi-metric-tile surface-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                Total de gastos
              </span>
              <span
                className="flex size-8 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "var(--expense-bg)",
                  color: "var(--expense-fg)",
                }}
              >
                <ArrowUpRight size={17} weight="bold" />
              </span>
            </div>
            <div className="mt-3">
              <p
                className="text-2xl font-bold tracking-tight tabular-nums font-mono"
                style={{ color: "var(--text-primary)" }}
              >
                {formatPEN(summary?.total_expense)}
              </p>
              <p
                className="mt-1.5 text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                {summary?.expenses_by_category.length || 0} categorías con gasto
                activo
              </p>
            </div>
          </div>

          {/* Balance Actual */}
          <div className="kpi-metric-tile surface-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                Balance actual
              </span>
              <span
                className="flex size-8 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "var(--brand-accent-subtle)",
                  color: "var(--brand-accent)",
                }}
              >
                <Scales size={17} weight="duotone" />
              </span>
            </div>
            <div className="mt-3">
              <p
                className="text-2xl font-bold tracking-tight tabular-nums font-mono"
                style={{
                  color:
                    balanceNum < 0
                      ? "var(--expense-fg)"
                      : "var(--text-primary)",
                }}
              >
                {formatPEN(summary?.balance)}
              </p>
              <p
                className="mt-1.5 text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                {netRateText}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Distribución por Categoría: Gastos e Ingresos lado a lado debajo de los KPIs */}
      {isLoading || !summary ? (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SkeletonBlock className="h-80" />
            <SkeletonBlock className="h-80" />
          </div>
          <SkeletonBlock className="h-80" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Distribución de Gastos por Categoría (Carmesí) */}
            <section className="surface-card rounded-2xl p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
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
                      Gastos por categoría
                    </h2>
                    <p
                      className="mt-0.5 text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Participación porcentual sobre el gasto total
                    </p>
                  </div>
                </div>
                <Link
                  href="/dashboard/categories"
                  className="text-xs font-semibold hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Categorías
                </Link>
              </div>
              <DeferredChartSlot
                fallback={<DonutChartSkeleton />}
                minHeightClass="min-h-56"
              >
                <CategoryBreakdownChart
                  variant="expense"
                  items={summary?.expenses_by_category || []}
                  totalAmount={summary?.total_expense || "0.00"}
                />
              </DeferredChartSlot>
            </section>

            {/* Distribución de Ingresos por Categoría (Esmeralda) */}
            <section className="surface-card rounded-2xl p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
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
                      Ingresos por categoría
                    </h2>
                    <p
                      className="mt-0.5 text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Participación porcentual sobre el ingreso total
                    </p>
                  </div>
                </div>
                <Link
                  href="/dashboard/categories"
                  className="text-xs font-semibold hover:underline"
                  style={{ color: "var(--brand-accent)" }}
                >
                  Categorías
                </Link>
              </div>
              <DeferredChartSlot
                fallback={<DonutChartSkeleton />}
                minHeightClass="min-h-56"
              >
                <CategoryBreakdownChart
                  variant="income"
                  items={summary?.incomes_by_category || []}
                  totalAmount={summary?.total_income || "0.00"}
                />
              </DeferredChartSlot>
            </section>
          </div>

          {/* 3. Flujo de Caja Comparativo (ancho completo para lectura temporal óptima) */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2
                  className="text-sm font-semibold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  Comparativa de ingresos y gastos
                </h2>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Evolución diaria del periodo ({dateRange.label})
                </p>
              </div>
            </div>
            <DeferredChartSlot
              fallback={<BarChartSkeleton />}
              minHeightClass="min-h-64"
            >
              <CashflowChart transactions={transactions} />
            </DeferredChartSlot>
          </section>
        </div>
      )}

      {/* 4. Últimas Transacciones */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2
              className="text-sm font-semibold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Últimas transacciones
            </h2>
            <p
              className="mt-0.5 text-xs"
              style={{ color: "var(--text-secondary)" }}
            >
              Movimientos más recientes dentro del periodo seleccionado
            </p>
          </div>
          <Link
            href="/dashboard/transactions"
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: "var(--text-primary)",
            }}
          >
            <span>Ver todas</span>
            <ArrowRight size={13} weight="bold" />
          </Link>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-2.5">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
          </div>
        ) : recentTransactions.length === 0 ? (
          <EmptyState
            icon={<ArrowsLeftRight size={22} weight="duotone" />}
            title="No hay transacciones registradas en este rango"
            description="Registra tu primer ingreso o gasto para poblar tu historial y activar las métricas del dashboard."
            actionLabel="Registrar primera transacción"
            onAction={() => setIsModalOpen(true)}
          />
        ) : (
          <RecentTransactionsTable
            transactions={recentTransactions}
            categoryMap={categoryMap}
          />
        )}
      </section>

      {isModalOpen ? (
        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          categories={categories}
          onSubmit={handleCreateTransaction}
          onQuickCreateCategory={handleQuickCreateCategory}
        />
      ) : null}
    </div>
  );
}
