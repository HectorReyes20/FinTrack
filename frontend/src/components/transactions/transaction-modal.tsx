"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { Modal } from "@/components/ui/modal";
import { toDateInputValue } from "@/lib/utils";
import type {
  Category,
  Transaction,
  TransactionCreate,
  TransactionType,
} from "@/types/api";

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  initialTransaction?: Transaction | null;
  defaultType?: TransactionType;
  onSubmit: (payload: TransactionCreate, editId?: number) => Promise<void>;
  onQuickCreateCategory?: (name: string) => Promise<Category>;
}

export function TransactionModal({
  isOpen,
  onClose,
  categories,
  initialTransaction,
  defaultType = "expense",
  onSubmit,
  onQuickCreateCategory,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [date, setDate] = useState(toDateInputValue());
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Quick category inline creator when user has no categories yet
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmount(initialTransaction.amount);
      setCategoryId(String(initialTransaction.category_id));
      const txDate = new Date(initialTransaction.date);
      setDate(
        Number.isNaN(txDate.getTime())
          ? toDateInputValue()
          : toDateInputValue(txDate)
      );
      setDescription(initialTransaction.description || "");
    } else {
      setType(defaultType);
      setAmount("");
      setCategoryId(categories[0] ? String(categories[0].id) : "");
      setDate(toDateInputValue());
      setDescription("");
    }
  }, [isOpen, initialTransaction, defaultType, categories]);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const trimmedAmount = amount.trim();

    if (!trimmedAmount) {
      nextErrors.amount = "Ingresa el importe del movimiento.";
    } else if (!/^\d+(\.\d{1,2})?$/.test(trimmedAmount)) {
      nextErrors.amount =
        "Ingresa un monto positivo válido con hasta 2 decimales (ej. 150.50).";
    } else if (Number.parseFloat(trimmedAmount) <= 0) {
      nextErrors.amount = "El monto debe ser estrictamente mayor que S/ 0.00.";
    } else if (Number.parseFloat(trimmedAmount) > 9999999999.99) {
      nextErrors.amount = "El monto excede el límite máximo permitido.";
    }

    if (!categoryId || Number.isNaN(Number(categoryId))) {
      nextErrors.category_id = "Selecciona una categoría para este movimiento.";
    }

    if (!date) {
      nextErrors.date = "Selecciona la fecha de la transacción.";
    }

    if (description.length > 255) {
      nextErrors.description =
        "La descripción no puede superar los 255 caracteres.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleQuickCategory = async () => {
    if (!onQuickCreateCategory || !newCategoryName.trim()) return;
    setCreatingCat(true);
    try {
      const created = await onQuickCreateCategory(newCategoryName.trim());
      setCategoryId(String(created.id));
      setNewCategoryName("");
      setErrors((prev) => ({ ...prev, category_id: "" }));
    } finally {
      setCreatingCat(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSaving(true);
    try {
      const isoDate = new Date(`${date}T12:00:00Z`).toISOString();
      await onSubmit(
        {
          amount: Number.parseFloat(amount).toFixed(2),
          type,
          category_id: Number(categoryId),
          date: isoDate,
          description: description.trim() || null,
        },
        initialTransaction?.id
      );
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        initialTransaction
          ? "Editar transacción"
          : "Registrar nueva transacción"
      }
      description="Los importes se registran con precisión decimal en Soles Peruanos (PEN)."
    >
      <form onSubmit={handleFormSubmit} noValidate className="flex flex-col gap-4">
        {/* Selector de Tipo: Ingreso vs Gasto */}
        <div className="flex flex-col gap-1.5">
          <span
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Tipo de movimiento
          </span>
          <div className="grid grid-cols-2 gap-2.5" role="group">
            <button
              type="button"
              onClick={() => setType("income")}
              className="btn-tactile flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-semibold"
              style={
                type === "income"
                  ? {
                      backgroundColor: "var(--income-bg)",
                      border: "1px solid var(--income-border)",
                      color: "var(--income-fg)",
                    }
                  : {
                      backgroundColor: "var(--bg-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }
              }
            >
              <ArrowDownLeft size={16} weight="bold" />
              <span>Ingreso</span>
            </button>

            <button
              type="button"
              onClick={() => setType("expense")}
              className="btn-tactile flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-semibold"
              style={
                type === "expense"
                  ? {
                      backgroundColor: "var(--expense-bg)",
                      border: "1px solid var(--expense-border)",
                      color: "var(--expense-fg)",
                    }
                  : {
                      backgroundColor: "var(--bg-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }
              }
            >
              <ArrowUpRight size={16} weight="bold" />
              <span>Gasto</span>
            </button>
          </div>
        </div>

        {/* Monto y Fecha */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="tx-amount"
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Importe (S/)
            </label>
            <input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-xs font-mono tabular-nums"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  errors.amount ? "var(--expense-fg)" : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
            {errors.amount ? (
              <p className="text-[11px] font-medium" style={{ color: "var(--expense-fg)" }}>
                {errors.amount}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="tx-date"
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Fecha
            </label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  errors.date ? "var(--expense-fg)" : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
            {errors.date ? (
              <p className="text-[11px] font-medium" style={{ color: "var(--expense-fg)" }}>
                {errors.date}
              </p>
            ) : null}
          </div>
        </div>

        {/* Categoría */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="tx-category"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Categoría
          </label>
          {categories.length > 0 ? (
            <select
              id="tx-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  errors.category_id
                    ? "var(--expense-fg)"
                    : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            >
              <option value="">Selecciona una categoría...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          ) : (
            <div
              className="rounded-xl p-3 flex flex-col gap-2"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px dashed var(--border-strong)",
              }}
            >
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Aún no tienes categorías. Crea tu primera categoría aquí mismo:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Ej. Salario o Alimentación"
                  className="flex-1 rounded-lg px-3 py-1.5 text-xs"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  type="button"
                  disabled={creatingCat || !newCategoryName.trim()}
                  onClick={() => void handleQuickCategory()}
                  className="btn-tactile inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--brand-primary)",
                    color: "var(--brand-primary-fg)",
                  }}
                >
                  <Plus size={14} weight="bold" />
                  <span>Crear</span>
                </button>
              </div>
            </div>
          )}
          {errors.category_id ? (
            <p className="text-[11px] font-medium" style={{ color: "var(--expense-fg)" }}>
              {errors.category_id}
            </p>
          ) : null}
        </div>

        {/* Descripción */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="tx-description"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Descripción{" "}
            <span className="font-normal" style={{ color: "var(--text-muted)" }}>
              (opcional)
            </span>
          </label>
          <input
            id="tx-description"
            type="text"
            maxLength={255}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ej. Pago de servicios, supermercado, consultoría..."
            className="w-full rounded-xl px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: "var(--bg-elevated)",
              border: "1px solid var(--border-strong)",
              color: "var(--text-primary)",
            }}
          />
          {errors.description ? (
            <p className="text-[11px] font-medium" style={{ color: "var(--expense-fg)" }}>
              {errors.description}
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2.5 border-t pt-4">
          <button
            type="button"
            onClick={onClose}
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
              : initialTransaction
              ? "Guardar cambios"
              : "Registrar movimiento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
