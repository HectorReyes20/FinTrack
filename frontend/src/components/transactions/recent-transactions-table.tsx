"use client";

import React, { memo } from "react";
import { ArrowDownLeft } from "@phosphor-icons/react/dist/ssr/ArrowDownLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { Tag } from "@phosphor-icons/react/dist/ssr/Tag";
import { formatDateShort, formatPEN } from "@/lib/utils";
import type { Transaction } from "@/types/api";

interface RecentTransactionsTableProps {
  transactions: Transaction[];
  categoryMap: Map<number, string>;
}

export const RecentTransactionsTable = memo(function RecentTransactionsTable({
  transactions,
  categoryMap,
}: RecentTransactionsTableProps) {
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
            <th className="py-3 pl-4 text-right">Importe (PEN)</th>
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
                <td className="py-3.5 pr-4 font-medium">
                  <span style={{ color: "var(--text-primary)" }}>
                    {tx.description || "Sin descripción"}
                  </span>
                </td>
                <td className="py-3.5 px-4">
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
                <td className="py-3.5 px-4">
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
                  className="py-3.5 px-4 whitespace-nowrap"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {formatDateShort(tx.date)}
                </td>
                <td
                  className="py-3.5 pl-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap"
                  style={{
                    color: isIncome
                      ? "var(--income-fg)"
                      : "var(--expense-fg)",
                  }}
                >
                  {isIncome ? "+" : "-"} {formatPEN(tx.amount)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
