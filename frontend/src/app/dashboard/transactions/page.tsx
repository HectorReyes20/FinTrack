"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { Funnel } from "@phosphor-icons/react/dist/ssr/Funnel";
import { ArrowsLeftRight } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { CaretLeft } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { reportService } from "@/services/report-service";
import { transactionService } from "@/services/transaction-service";
import { categoryService } from "@/services/category-service";
import { TransactionModal } from "@/components/transactions/transaction-modal";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { Modal } from "@/components/ui/modal";
import {
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from "@/components/ui/state-blocks";
import { useToast } from "@/components/ui/toast";
import { useTheme } from "@/context/theme-context";
import { formatDateShort, formatPEN, parseDecimal } from "@/lib/utils";
import { ApiError } from "@/lib/api-client";
import type {
  Category,
  ReportSummary,
  Transaction,
  TransactionCreate,
  TransactionType,
} from "@/types/api";

const PAGE_SIZE = 10;

export default function TransactionsPage() {
  const { notify } = useToast();
  const { preferences } = useTheme();

  const [periodSummary, setPeriodSummary] = useState<ReportSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros enviados al backend
  const [filterType, setFilterType] = useState<string>("all");
  const [filterCategoryId, setFilterCategoryId] = useState<string>("all");
  const [filterStartDate, setFilterStartDate] = useState<string>("");
  const [filterEndDate, setFilterEndDate] = useState<string>("");

  // Búsqueda local por descripción y paginación
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Estado de modales (Crear/Editar y Confirmar Eliminación)
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalDefaultType, setModalDefaultType] =
    useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const startIso = filterStartDate
        ? new Date(`${filterStartDate}T00:00:00Z`).toISOString()
        : undefined;
      const endIso = filterEndDate
        ? new Date(`${filterEndDate}T23:59:59Z`).toISOString()
        : undefined;

      const [summaryRes, txList, catList] = await Promise.all([
        reportService.getSummary({
          start_date: startIso,
          end_date: endIso,
        }),
        transactionService.list({
          type:
            filterType === "income" || filterType === "expense"
              ? filterType
              : undefined,
          category_id:
            filterCategoryId !== "all" ? Number(filterCategoryId) : undefined,
          start_date: startIso,
          end_date: endIso,
        }),
        categoryService.list(),
      ]);

      setPeriodSummary(summaryRes);
      setTransactions(txList);
      setCategories(catList);
      setCurrentPage(1);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudieron cargar las transacciones.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [filterType, filterCategoryId, filterStartDate, filterEndDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [categories]);

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return transactions;

    return transactions.filter((tx) => {
      const desc = (tx.description || "").toLowerCase();
      const catName = (categoryMap.get(tx.category_id) || "").toLowerCase();
      return desc.includes(query) || catName.includes(query);
    });
  }, [transactions, searchQuery, categoryMap]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / PAGE_SIZE)
  );
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, currentPage]);

  const filteredTotals = useMemo(() => {
    const hasNarrowFilter =
      filterType !== "all" ||
      filterCategoryId !== "all" ||
      Boolean(searchQuery.trim());

    if (!hasNarrowFilter && periodSummary) {
      const income = parseDecimal(periodSummary.total_income);
      const expense = parseDecimal(periodSummary.total_expense);
      return { income, expense, net: parseDecimal(periodSummary.balance) };
    }

    let income = 0;
    let expense = 0;
    for (const tx of filteredTransactions) {
      const val = parseDecimal(tx.amount);
      if (tx.type === "income") income += val;
      else expense += val;
    }
    return { income, expense, net: income - expense };
  }, [
    filteredTransactions,
    filterType,
    filterCategoryId,
    searchQuery,
    periodSummary,
  ]);

  const handleOpenCreate = useCallback((type: TransactionType) => {
    setEditingTx(null);
    setModalDefaultType(type);
    setIsModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setModalDefaultType(tx.type);
    setIsModalOpen(true);
  }, []);

  const handleRequestDelete = useCallback((tx: Transaction) => {
    setDeletingTx(tx);
  }, []);

  const handleSaveTransaction = async (
    payload: TransactionCreate,
    editId?: number
  ) => {
    try {
      if (editId) {
        await transactionService.update(editId, payload);
        notify({
          title: "Transacción actualizada",
          description: "Los cambios se guardaron correctamente.",
          variant: "success",
        });
      } else {
        await transactionService.create(payload);
        notify({
          title: "Transacción registrada",
          description: `Se registró el ${
            payload.type === "income" ? "ingreso" : "gasto"
          } por ${formatPEN(payload.amount)}.`,
          variant: "success",
        });
      }
      await loadData();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo guardar la transacción.";
      notify({
        title: "Error al guardar",
        description: msg,
        variant: "error",
      });
      throw err;
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setIsDeleting(true);
    try {
      await transactionService.remove(deletingTx.id);
      notify({
        title: "Transacción eliminada",
        description: "El movimiento fue eliminado de tu historial.",
        variant: "info",
      });
      setDeletingTx(null);
      await loadData();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo eliminar la transacción.";
      notify({
        title: "Error al eliminar",
        description: msg,
        variant: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleQuickCreateCategory = async (name: string): Promise<Category> => {
    const created = await categoryService.create({ name });
    setCategories((prev) => [...prev, created]);
    return created;
  };

  const clearFilters = () => {
    setFilterType("all");
    setFilterCategoryId("all");
    setFilterStartDate("");
    setFilterEndDate("");
    setSearchQuery("");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Transacciones
          </h1>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--text-secondary)" }}
          >
            Gestiona y audita todos tus ingresos y gastos en Soles (PEN)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleOpenCreate("income")}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            style={{
              backgroundColor: "var(--income-bg)",
              border: "1px solid var(--income-border)",
              color: "var(--income-fg)",
            }}
          >
            <ArrowDownLeft size={15} weight="bold" />
            <span>Registrar ingreso</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreate("expense")}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            style={{
              backgroundColor: "var(--brand-primary)",
              color: "var(--brand-primary-fg)",
            }}
          >
            <ArrowUpRight size={15} weight="bold" />
            <span>Registrar gasto</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <section className="surface-card rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* Search by description */}
          <div className="lg:col-span-4 flex flex-col gap-1.5">
            <label
              htmlFor="tx-search"
              className="text-[11px] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Buscar por descripción o categoría
            </label>
            <div className="relative">
              <MagnifyingGlass
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                id="tx-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Buscar movimiento..."
                className="w-full rounded-xl pl-9 pr-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  border: "1px solid var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          {/* Filter by Type */}
          <div className="lg:col-span-2 flex flex-col gap-1.5">
            <label
              htmlFor="tx-filter-type"
              className="text-[11px] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Tipo
            </label>
            <select
              id="tx-filter-type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">Todos los tipos</option>
              <option value="income">Solo ingresos</option>
              <option value="expense">Solo gastos</option>
            </select>
          </div>

          {/* Filter by Category */}
          <div className="lg:col-span-2 flex flex-col gap-1.5">
            <label
              htmlFor="tx-filter-category"
              className="text-[11px] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Categoría
            </label>
            <select
              id="tx-filter-category"
              value={filterCategoryId}
              onChange={(e) => setFilterCategoryId(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">Todas</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Start Date */}
          <div className="lg:col-span-2 flex flex-col gap-1.5">
            <label
              htmlFor="tx-filter-start"
              className="text-[11px] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Desde
            </label>
            <input
              id="tx-filter-start"
              type="date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="w-full rounded-xl px-2.5 py-2 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* Filter End Date */}
          <div className="lg:col-span-2 flex flex-col gap-1.5">
            <label
              htmlFor="tx-filter-end"
              className="text-[11px] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              Hasta
            </label>
            <input
              id="tx-filter-end"
              type="date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="w-full rounded-xl px-2.5 py-2 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        {/* Summary Strip of Active Filter Results */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <span style={{ color: "var(--text-secondary)" }}>
              Mostrando{" "}
              <strong style={{ color: "var(--text-primary)" }}>
                {filteredTransactions.length}
              </strong>{" "}
              movimientos
            </span>
            <span className="font-mono tabular-nums" style={{ color: "var(--income-fg)" }}>
              Ingresos: +{formatPEN(filteredTotals.income)}
            </span>
            <span className="font-mono tabular-nums" style={{ color: "var(--expense-fg)" }}>
              Gastos: -{formatPEN(filteredTotals.expense)}
            </span>
          </div>

          {(filterType !== "all" ||
            filterCategoryId !== "all" ||
            filterStartDate ||
            filterEndDate ||
            searchQuery) && (
            <button
              type="button"
              onClick={clearFilters}
              className="btn-tactile inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              <Funnel size={13} />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </section>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void loadData()} />
      ) : null}

      {/* Transactions Table */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        {isLoading ? (
          <div className="flex flex-col gap-3">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
          </div>
        ) : filteredTransactions.length === 0 ? (
          <EmptyState
            icon={<ArrowsLeftRight size={22} weight="duotone" />}
            title="No se encontraron transacciones"
            description="No hay movimientos que coincidan con los filtros actuales o aún no has registrado transacciones."
            actionLabel="Registrar transacción"
            onAction={() => handleOpenCreate("expense")}
          />
        ) : (
          <>
            <TransactionsTable
              transactions={paginatedTransactions}
              categoryMap={categoryMap}
              compact={preferences.compactTables}
              onEdit={handleOpenEdit}
              onDelete={handleRequestDelete}
            />

            {/* Pagination Footer */}
            {totalPages > 1 ? (
              <div
                className="mt-4 flex items-center justify-between border-t pt-4 text-xs"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span style={{ color: "var(--text-secondary)" }}>
                  Página{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {currentPage}
                  </strong>{" "}
                  de {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="btn-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <CaretLeft size={13} weight="bold" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    className="btn-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <span>Siguiente</span>
                    <CaretRight size={13} weight="bold" />
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Create / Edit Modal */}
      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
        }}
        categories={categories}
        initialTransaction={editingTx}
        defaultType={modalDefaultType}
        onSubmit={handleSaveTransaction}
        onQuickCreateCategory={handleQuickCreateCategory}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        title="Confirmar eliminación"
        description="Esta acción eliminará el movimiento de forma permanente y actualizará tu balance."
        maxWidthClass="max-w-md"
      >
        {deletingTx ? (
          <div className="flex flex-col gap-4">
            <div
              className="rounded-xl p-3.5 text-xs flex items-center justify-between"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div>
                <p
                  className="font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {deletingTx.description || "Movimiento sin descripción"}
                </p>
                <p
                  className="mt-0.5 text-[11px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {formatDateShort(deletingTx.date)}
                </p>
              </div>
              <span
                className="font-mono font-bold tabular-nums"
                style={{
                  color:
                    deletingTx.type === "income"
                      ? "var(--income-fg)"
                      : "var(--expense-fg)",
                }}
              >
                {formatPEN(deletingTx.amount)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingTx(null)}
                className="btn-tactile rounded-xl px-4 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: "var(--danger-bg)",
                  color: "var(--danger-fg)",
                }}
              >
                {isDeleting ? "Eliminando..." : "Eliminar definitivamente"}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
