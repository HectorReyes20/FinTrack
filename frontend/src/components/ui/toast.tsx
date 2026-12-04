"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { Info } from "@phosphor-icons/react/dist/ssr/Info";
import { X } from "@phosphor-icons/react/dist/ssr/X";

export type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="surface-popover pointer-events-auto flex items-start gap-3 rounded-xl p-4 transition-all duration-200"
          >
            {t.variant === "success" ? (
              <CheckCircle
                size={20}
                weight="fill"
                className="mt-0.5 shrink-0"
                style={{ color: "var(--income-fg)" }}
              />
            ) : t.variant === "error" ? (
              <WarningCircle
                size={20}
                weight="fill"
                className="mt-0.5 shrink-0"
                style={{ color: "var(--expense-fg)" }}
              />
            ) : (
              <Info
                size={20}
                weight="fill"
                className="mt-0.5 shrink-0"
                style={{ color: "var(--brand-accent)" }}
              />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {t.title}
              </p>
              {t.description ? (
                <p
                  className="mt-0.5 text-xs leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {t.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Cerrar notificación"
              title="Cerrar notificación"
              className="btn-tactile rounded-lg p-1 hover:opacity-80"
              style={{ color: "var(--text-muted)" }}
            >
              <X size={16} alt="Cerrar notificación" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast debe utilizarse dentro de un ToastProvider");
  }
  return ctx;
}
