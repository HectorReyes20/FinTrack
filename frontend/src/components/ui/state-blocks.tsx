"use client";

import React from "react";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { ArrowClockwise } from "@phosphor-icons/react/dist/ssr/ArrowClockwise";

export function SkeletonBlock({ className = "h-24 w-full" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl ${className}`}
      style={{
        backgroundColor: "var(--bg-elevated)",
        border: "1px solid var(--border-subtle)",
      }}
      aria-hidden="true"
    />
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div
        className="flex size-12 items-center justify-center rounded-xl"
        style={{
          backgroundColor: "var(--brand-accent-subtle)",
          color: "var(--brand-accent)",
        }}
      >
        {icon}
      </div>
      <h3
        className="mt-4 text-base font-semibold tracking-tight"
        style={{ color: "var(--text-primary)" }}
      >
        {title}
      </h3>
      <p
        className="mt-1.5 max-w-md text-xs leading-relaxed"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="btn-tactile mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          style={{
            backgroundColor: "var(--brand-primary)",
            color: "var(--brand-primary-fg)",
          }}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-3.5"
      style={{
        backgroundColor: "var(--expense-bg)",
        border: "1px solid var(--expense-border)",
        color: "var(--expense-fg)",
      }}
    >
      <div className="flex items-center gap-2.5">
        <WarningCircle size={20} weight="fill" className="shrink-0" />
        <p className="text-xs font-medium">{message}</p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <ArrowClockwise size={14} weight="bold" />
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
