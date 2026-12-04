"use client";

import React, { memo } from "react";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { PencilSimple } from "@phosphor-icons/react/dist/ssr/PencilSimple";
import { Trash } from "@phosphor-icons/react/dist/ssr/Trash";
import { Tag } from "@phosphor-icons/react/dist/ssr/Tag";
import { formatDateShort, formatPEN } from "@/lib/utils";
import type { Transaction } from "@/types/api";

interface TransactionsTableProps {
  transactions: Transaction[];
  categoryMap: Map<number, string>;
  compact: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

export const TransactionsTable = memo(function TransactionsTable({
  transactions,
  categoryMap,
  compact,
  onEdit,
  onDelete,
}: TransactionsTableProps) {
  const cellPadding = compact ? "py-2.5" : "py-3.5";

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
            <th className="py-3 pr-4">Descripción</th>
            <th className="py-3 px-4">Categoría</th>
            <th className="py-3 px-4">Tipo</th>
            <th className="py-3 px-4">Fecha</th>
            <th className="py-3 px-4 text-right">Importe (PEN)</th>
            <th className="py-3 pl-4 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y text-xs">
          {transactions.map((tx) => {
            const isIncome = tx.type === "income";
            const catName =
              categoryMap.get(tx.category_id) ||
              `Categoría #${tx.category_id}`;

            return (
              <tr
                key={tx.id}
                className="transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
              >
                <td className={`${cellPadding} pr-4 font-medium`}>
                  <span style={{ color: "var(--text-primary)" }}>
                    {tx.description || "Sin descripción"}
                  </span>
                </td>
                <td className={`${cellPadding} px-4`}>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <Tag size={12} weight="duotone" />
                    {catName}
                  </span>
                </td>
                <td className={`${cellPadding} px-4`}>
                  <span
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    style={
                      isIncome
                        ? {
                            backgroundColor: "var(--income-bg)",
                            color: "var(--income-fg)",
                            border: "1px solid var(--income-border)",
                          }
                        : {
                            backgroundColor: "var(--expense-bg)",
                            color: "var(--expense-fg)",
                            border: "1px solid var(--expense-border)",
                          }
                    }
                  >
                    {isIncome ? (
                      <ArrowDownLeft size={12} weight="bold" />
                    ) : (
                      <ArrowUpRight size={12} weight="bold" />
                    )}
                    {isIncome ? "Ingreso" : "Gasto"}
                  </span>
                </td>
                <td
                  className={`${cellPadding} px-4 whitespace-nowrap`}
                  style={{ color: "var(--text-secondary)" }}
                >
                  {formatDateShort(tx.date)}
                </td>
                <td
                  className={`${cellPadding} px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap`}
                  style={{
                    color: isIncome
                      ? "var(--income-fg)"
                      : "var(--expense-fg)",
                  }}
                >
                  {isIncome ? "+" : "-"} {formatPEN(tx.amount)}
                </td>
                <td
                  className={`${cellPadding} pl-4 text-right whitespace-nowrap`}
                >
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEdit(tx)}
                      aria-label="Editar transacción"
                      title="Editar transacción"
                      className="btn-tactile rounded-lg p-1.5"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <PencilSimple
                        size={14}
                        weight="bold"
                        alt="Editar transacción"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(tx)}
                      aria-label="Eliminar transacción"
                      title="Eliminar transacción"
                      className="btn-tactile rounded-lg p-1.5"
                      style={{
                        backgroundColor: "var(--expense-bg)",
                        color: "var(--expense-fg)",
                      }}
                    >
                      <Trash
                        size={14}
                        weight="bold"
                        alt="Eliminar transacción"
                      />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
