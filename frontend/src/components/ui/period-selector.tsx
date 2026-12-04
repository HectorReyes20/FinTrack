"use client";

import React from "react";
import { CalendarBlank } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import type { DateRangePreset } from "@/types/api";

interface PeriodSelectorProps {
  preset: DateRangePreset;
  onPresetChange: (preset: DateRangePreset) => void;
  customStart: string;
  customEnd: string;
  onCustomStartChange: (val: string) => void;
  onCustomEndChange: (val: string) => void;
}

const PRESET_OPTIONS: { value: DateRangePreset; label: string }[] = [
  { value: "7d", label: "7 días" },
  { value: "30d", label: "30 días" },
  { value: "this_month", label: "Este mes" },
  { value: "last_month", label: "Mes anterior" },
  { value: "all", label: "Todo" },
  { value: "custom", label: "Personalizado" },
];

export function PeriodSelector({
  preset,
  onPresetChange,
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
}: PeriodSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-xl p-1"
        style={{
          backgroundColor: "var(--bg-elevated)",
          border: "1px solid var(--border-subtle)",
        }}
        role="group"
        aria-label="Selector de periodo"
      >
        <span
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 text-xs font-medium"
          style={{ color: "var(--text-muted)" }}
        >
          <CalendarBlank size={14} weight="duotone" />
          Periodo
        </span>
        {PRESET_OPTIONS.map((opt) => {
          const active = preset === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onPresetChange(opt.value)}
              className="btn-tactile rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={
                active
                  ? {
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                      boxShadow: "var(--shadow-card)",
                    }
                  : {
                      color: "var(--text-secondary)",
                    }
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {preset === "custom" ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="period-custom-start"
              className="text-xs font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              Desde
            </label>
            <input
              id="period-custom-start"
              type="date"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="period-custom-end"
              className="text-xs font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              Hasta
            </label>
            <input
              id="period-custom-end"
              type="date"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
