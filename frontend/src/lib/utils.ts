import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { DateRangePreset } from "@/types/api";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formatea un monto numérico o string Decimal a Soles Peruanos (PEN - S/).
 */
export function formatPEN(value: string | number | null | undefined): string {
  const numeric = typeof value === "string" ? Number.parseFloat(value) : Number(value ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;

  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeValue);
}

/**
 * Convierte de forma segura un string Decimal del backend a número para gráficos.
 */
export function parseDecimal(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Formatea una fecha ISO 8601 en formato legible corto (ej. "12 nov 2026").
 */
export function formatDateShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Formatea una fecha ISO 8601 con hora (ej. "12 nov 2026, 14:30").
 */
export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Convierte una fecha a string YYYY-MM-DD para inputs type="date".
 */
export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Calcula los límites start_date y end_date en ISO 8601 UTC según el periodo seleccionado.
 */
export function getDateRangeFromPreset(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): { start_date?: string; end_date?: string; label: string } {
  const now = new Date();

  if (preset === "all") {
    return { label: "Todo el historial" };
  }

  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 7);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return {
      start_date: start.toISOString(),
      end_date: end.toISOString(),
      label: "Últimos 7 días",
    };
  }

  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 30);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return {
      start_date: start.toISOString(),
      end_date: end.toISOString(),
      label: "Últimos 30 días",
    };
  }

  if (preset === "this_month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return {
      start_date: start.toISOString(),
      end_date: end.toISOString(),
      label: "Este mes",
    };
  }

  if (preset === "last_month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return {
      start_date: start.toISOString(),
      end_date: end.toISOString(),
      label: "Mes anterior",
    };
  }

  // Rango personalizado
  const result: { start_date?: string; end_date?: string; label: string } = {
    label: "Rango personalizado",
  };
  if (customStart) {
    result.start_date = new Date(`${customStart}T00:00:00`).toISOString();
  }
  if (customEnd) {
    result.end_date = new Date(`${customEnd}T23:59:59.999`).toISOString();
  }
  return result;
}
