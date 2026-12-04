"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Tag } from "@phosphor-icons/react/dist/ssr/Tag";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { PencilSimple } from "@phosphor-icons/react/dist/ssr/PencilSimple";
import { Trash } from "@phosphor-icons/react/dist/ssr/Trash";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { LockSimple } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { categoryService } from "@/services/category-service";
import { transactionService } from "@/services/transaction-service";
import { Modal } from "@/components/ui/modal";
import {
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from "@/components/ui/state-blocks";
import { useToast } from "@/components/ui/toast";
import { useTheme } from "@/context/theme-context";
import { formatPEN, parseDecimal } from "@/lib/utils";
import { ApiError } from "@/lib/api-client";
import type { Category, Transaction } from "@/types/api";

const COLOR_SWATCHES = [
  "#0d9488",
  "#0284c7",
  "#4f46e5",
  "#d97706",
  "#e11d48",
  "#059669",
  "#7c3aed",
  "#db2777",
];

export default function CategoriesPage() {
  const { notify } = useToast();
  const { getCategoryVisualMeta, setCategoryVisualMeta } = useTheme();

  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Create / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>(COLOR_SWATCHES[0]);
  const [intendedType, setIntendedType] = useState<"income" | "expense" | "both">(
    "expense"
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Delete confirmation modal state
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [catList, txList] = await Promise.all([
        categoryService.list(),
        transactionService.list(),
      ]);
      setCategories(catList);
      setTransactions(txList);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudieron cargar las categorías.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Estadísticas reales por categoría a partir de las transacciones del usuario
  const categoryStats = useMemo(() => {
    const stats = new Map<
      number,
      { count: number; incomeTotal: number; expenseTotal: number }
    >();

    for (const tx of transactions) {
      const current = stats.get(tx.category_id) || {
        count: 0,
        incomeTotal: 0,
        expenseTotal: 0,
      };
      current.count += 1;
      const amount = parseDecimal(tx.amount);
      if (tx.type === "income") {
        current.incomeTotal += amount;
      } else {
        current.expenseTotal += amount;
      }
      stats.set(tx.category_id, current);
    }
    return stats;
  }, [transactions]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setCategoryName("");
    setSelectedColor(
      COLOR_SWATCHES[categories.length % COLOR_SWATCHES.length]
    );
    setIntendedType("expense");
    setNameError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    const meta = getCategoryVisualMeta(cat.id, cat.name);
    setEditingCategory(cat);
    setCategoryName(cat.name);
    setSelectedColor(meta.color);
    setIntendedType(meta.intendedType);
    setNameError(null);
    setIsModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = categoryName.trim();
    if (!cleaned) {
      setNameError("El nombre de la categoría no puede estar vacío.");
      return;
    }
    if (cleaned.length > 100) {
      setNameError("El nombre no puede exceder los 100 caracteres.");
      return;
    }

    setIsSaving(true);
    try {
      if (editingCategory) {
        const updated = await categoryService.update(editingCategory.id, {
          name: cleaned,
        });
        setCategoryVisualMeta(updated.id, {
          color: selectedColor,
          intendedType,
        });
        notify({
          title: "Categoría actualizada",
          description: `Se actualizó "${updated.name}".`,
          variant: "success",
        });
      } else {
        const created = await categoryService.create({ name: cleaned });
        setCategoryVisualMeta(created.id, {
          color: selectedColor,
          intendedType,
        });
        notify({
          title: "Categoría creada",
          description: `Se creó la categoría "${created.name}".`,
          variant: "success",
        });
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo guardar la categoría.";
      setNameError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setIsDeleting(true);
    try {
      await categoryService.remove(deletingCategory.id);
      notify({
        title: "Categoría eliminada",
        description: `Se eliminó "${deletingCategory.name}".`,
        variant: "info",
      });
      setDeletingCategory(null);
      await loadData();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo eliminar la categoría.";
      notify({
        title: "No se puede eliminar",
        description: msg,
        variant: "error",
      });
      setDeletingCategory(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Categorías
          </h1>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--text-secondary)" }}
          >
            Organiza tus fuentes de ingreso y partidas de gasto con protección de
            integridad contable
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn-tactile inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          style={{
            backgroundColor: "var(--brand-primary)",
            color: "var(--brand-primary-fg)",
          }}
        >
          <Plus size={15} weight="bold" />
          <span>Nueva categoría</span>
        </button>
      </div>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void loadData()} />
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonBlock className="h-36" />
          <SkeletonBlock className="h-36" />
          <SkeletonBlock className="h-36" />
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<Tag size={22} weight="duotone" />}
          title="Aún no has creado categorías"
          description="Crea categorías como Salario, Inversiones, Alimentación o Vivienda para clasificar tus movimientos."
          actionLabel="Crear primera categoría"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const stat = categoryStats.get(cat.id) || {
              count: 0,
              incomeTotal: 0,
              expenseTotal: 0,
            };
            const meta = getCategoryVisualMeta(cat.id, cat.name);

            // Determinar orientación visual combinando movimientos reales y preferencia
            const effectiveType =
              stat.incomeTotal > 0 && stat.expenseTotal === 0
                ? "income"
                : stat.expenseTotal > 0 && stat.incomeTotal === 0
                ? "expense"
                : stat.incomeTotal > 0 && stat.expenseTotal > 0
                ? "both"
                : meta.intendedType;

            return (
              <div
                key={cat.id}
                className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      <Tag size={18} weight="fill" />
                    </span>
                    <div className="min-w-0">
                      <h3
                        className="text-sm font-bold truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {cat.name}
                      </h3>
                      <div className="mt-1 flex items-center gap-1.5">
                        {effectiveType === "income" ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: "var(--income-bg)",
                              color: "var(--income-fg)",
                            }}
                          >
                            <ArrowDownLeft size={10} weight="bold" />
                            Ingresos
                          </span>
                        ) : effectiveType === "expense" ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: "var(--expense-bg)",
                              color: "var(--expense-fg)",
                            }}
                          >
                            <ArrowUpRight size={10} weight="bold" />
                            Gastos
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: "var(--brand-accent-subtle)",
                              color: "var(--brand-accent)",
                            }}
                          >
                            Mixta (Ingresos / Gastos)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      aria-label={`Editar categoría ${cat.name}`}
                      title="Editar categoría"
                      className="btn-tactile rounded-lg p-1.5"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <PencilSimple
                        size={14}
                        weight="bold"
                        alt={`Editar categoría ${cat.name}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCategory(cat)}
                      aria-label={`Eliminar categoría ${cat.name}`}
                      title={
                        stat.count > 0
                          ? "Protegida: tiene transacciones asociadas"
                          : "Eliminar categoría"
                      }
                      className="btn-tactile rounded-lg p-1.5"
                      style={{
                        backgroundColor:
                          stat.count > 0
                            ? "var(--bg-elevated)"
                            : "var(--expense-bg)",
                        color:
                          stat.count > 0
                            ? "var(--text-muted)"
                            : "var(--expense-fg)",
                      }}
                    >
                      {stat.count > 0 ? (
                        <LockSimple
                          size={14}
                          weight="bold"
                          alt={`Categoría ${cat.name} protegida`}
                        />
                      ) : (
                        <Trash
                          size={14}
                          weight="bold"
                          alt={`Eliminar categoría ${cat.name}`}
                        />
                      )}
                    </button>
                  </div>
                </div>

                {/* Resumen de Actividad de la Categoría */}
                <div
                  className="border-t pt-3 flex items-center justify-between text-xs"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span style={{ color: "var(--text-secondary)" }}>
                    {stat.count}{" "}
                    {stat.count === 1 ? "transacción" : "transacciones"}
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] font-semibold">
                    {stat.incomeTotal > 0 ? (
                      <span style={{ color: "var(--income-fg)" }}>
                        +{formatPEN(stat.incomeTotal)}
                      </span>
                    ) : null}
                    {stat.expenseTotal > 0 ? (
                      <span style={{ color: "var(--expense-fg)" }}>
                        -{formatPEN(stat.expenseTotal)}
                      </span>
                    ) : null}
                    {stat.count === 0 ? (
                      <span style={{ color: "var(--text-muted)" }}>
                        S/ 0.00
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingCategory ? "Editar categoría" : "Crear nueva categoría"
        }
        description="El backend valida que no existan nombres duplicados para tu usuario."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveCategory} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="cat-name"
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Nombre de la categoría
            </label>
            <input
              id="cat-name"
              type="text"
              maxLength={100}
              value={categoryName}
              onChange={(e) => {
                setCategoryName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="Ej. Alimentación, Salario, Inversiones..."
              className="w-full rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  nameError ? "var(--expense-fg)" : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
            {nameError ? (
              <p className="text-[11px] font-medium" style={{ color: "var(--expense-fg)" }}>
                {nameError}
              </p>
            ) : null}
          </div>

          {/* Clasificación visual (Ingresos vs Gastos) */}
          <div className="flex flex-col gap-1.5">
            <span
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Uso principal (identificación visual)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "expense", label: "Gastos" },
                  { value: "income", label: "Ingresos" },
                  { value: "both", label: "Mixta" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setIntendedType(opt.value)}
                  className="btn-tactile rounded-xl py-2 px-2.5 text-xs font-semibold"
                  style={
                    intendedType === opt.value
                      ? {
                          backgroundColor: "var(--brand-accent-subtle)",
                          color: "var(--brand-accent)",
                          border: "1px solid var(--brand-accent)",
                        }
                      : {
                          backgroundColor: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          border: "1px solid var(--border-subtle)",
                        }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color Identificador */}
          <div className="flex flex-col gap-1.5">
            <span
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Color identificador
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setSelectedColor(swatch)}
                  aria-label={`Seleccionar color ${swatch}`}
                  className="size-7 rounded-full transition-transform"
                  style={{
                    backgroundColor: swatch,
                    transform:
                      selectedColor === swatch ? "scale(1.15)" : "scale(1)",
                    outline:
                      selectedColor === swatch
                        ? "2px solid var(--text-primary)"
                        : "none",
                    outlineOffset: "2px",
                  }}
                />
              ))}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-end gap-2.5 border-t pt-4">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="btn-tactile rounded-xl px-4 py-2 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-secondary)",
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              style={{
                backgroundColor: "var(--brand-primary)",
                color: "var(--brand-primary-fg)",
              }}
            >
              {isSaving
                ? "Guardando..."
                : editingCategory
                ? "Guardar cambios"
                : "Crear categoría"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Category Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title="Eliminar categoría"
        description="Por integridad referencial, solo pueden eliminarse categorías sin transacciones asociadas."
        maxWidthClass="max-w-md"
      >
        {deletingCategory ? (
          <div className="flex flex-col gap-4">
            {(() => {
              const count = categoryStats.get(deletingCategory.id)?.count || 0;
              if (count > 0) {
                return (
                  <div
                    className="rounded-xl p-3.5 text-xs"
                    style={{
                      backgroundColor: "var(--expense-bg)",
                      border: "1px solid var(--expense-border)",
                      color: "var(--expense-fg)",
                    }}
                  >
                    La categoría <strong>{deletingCategory.name}</strong> tiene{" "}
                    <strong>{count}</strong>{" "}
                    {count === 1
                      ? "transacción asociada"
                      : "transacciones asociadas"}
                    . Para eliminarla, primero reasigna o elimina dichos
                    movimientos en la sección de Transacciones.
                  </div>
                );
              }
              return (
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  ¿Estás seguro de que deseas eliminar la categoría{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {deletingCategory.name}
                  </strong>
                  ?
                </p>
              );
            })()}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="btn-tactile rounded-xl px-4 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                Cerrar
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
                {isDeleting ? "Eliminando..." : "Confirmar eliminación"}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
