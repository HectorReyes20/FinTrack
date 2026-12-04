"use client";

import React from "react";
import Link from "next/link";
import { Sun } from "@phosphor-icons/react/dist/ssr/Sun";
import { Moon } from "@phosphor-icons/react/dist/ssr/Moon";
import { TrendUp } from "@phosphor-icons/react/dist/ssr/TrendUp";
import { FinTrackLogo } from "@/components/brand/fintrack-logo";
import { useTheme } from "@/context/theme-context";

interface AuthShellProps {
  mode: "login" | "register" | "recovery";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const CANDLES = [
  { x: 46, wickTop: 238, wickBot: 306, bodyY: 256, bodyH: 34, bullish: true },
  { x: 86, wickTop: 222, wickBot: 288, bodyY: 236, bodyH: 36, bullish: true },
  { x: 126, wickTop: 232, wickBot: 292, bodyY: 248, bodyH: 26, bullish: false },
  { x: 166, wickTop: 196, wickBot: 268, bodyY: 212, bodyH: 40, bullish: true },
  { x: 206, wickTop: 208, wickBot: 274, bodyY: 226, bodyH: 28, bullish: false },
  { x: 246, wickTop: 170, wickBot: 244, bodyY: 186, bodyH: 42, bullish: true },
  { x: 286, wickTop: 152, wickBot: 222, bodyY: 166, bodyH: 38, bullish: true },
  { x: 326, wickTop: 164, wickBot: 232, bodyY: 180, bodyH: 32, bullish: false },
  { x: 366, wickTop: 122, wickBot: 198, bodyY: 138, bodyH: 44, bullish: true },
  { x: 406, wickTop: 94, wickBot: 174, bodyY: 112, bodyH: 46, bullish: true },
];

export function AuthShell({ mode, title, subtitle, children }: AuthShellProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <div
      className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center px-4 py-6 sm:px-6 lg:px-8 overflow-hidden"
      style={{
        backgroundColor: "#080B11",
        backgroundImage:
          "radial-gradient(circle at 12% 18%, rgba(20, 184, 166, 0.24) 0%, transparent 46%), radial-gradient(circle at 88% 82%, rgba(15, 118, 110, 0.32) 0%, transparent 52%), linear-gradient(135deg, #061318 0%, #080B11 52%, #072226 100%)",
      }}
    >
      {/* Subtle architectural contour background (zero raster assets) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 h-full w-full opacity-25"
      >
        <path
          d="M-120 180 C 260 60, 520 320, 920 190 C 1220 90, 1380 210, 1560 120"
          fill="none"
          stroke="#14B8A6"
          strokeWidth="1"
          strokeOpacity="0.35"
        />
        <path
          d="M-120 720 C 310 590, 680 860, 1080 700 C 1290 615, 1410 680, 1560 620"
          fill="none"
          stroke="#14B8A6"
          strokeWidth="1"
          strokeOpacity="0.28"
        />
        <path
          d="M-80 460 C 380 390, 740 530, 1520 410"
          fill="none"
          stroke="#2DD4BF"
          strokeWidth="0.75"
          strokeOpacity="0.18"
        />
      </svg>

      {/* Top Bar: Theme toggle floating outside the card */}
      <div className="relative z-10 w-full max-w-[1060px] mb-4 flex justify-end">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
          }
          title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          className="btn-tactile inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium backdrop-blur-md"
          style={{
            backgroundColor: "rgba(15, 20, 31, 0.72)",
            border: "1px solid rgba(45, 212, 191, 0.25)",
            color: "#F1F5F9",
          }}
        >
          {isDark ? (
            <>
              <Sun size={14} weight="duotone" alt="Cambiar a modo claro" />
              <span>Modo claro</span>
            </>
          ) : (
            <>
              <Moon size={14} weight="duotone" alt="Cambiar a modo oscuro" />
              <span>Modo oscuro</span>
            </>
          )}
        </button>
      </div>

      {/* Main Floating Split Card */}
      <main
        className="relative z-10 w-full max-w-[1060px] rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
        style={{
          backgroundColor: isDark ? "#0F141F" : "#FFFFFF",
          border: isDark
            ? "1px solid rgba(148, 163, 184, 0.14)"
            : "1px solid rgba(255, 255, 255, 0.65)",
          boxShadow: isDark
            ? "0 28px 70px -15px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(20, 184, 166, 0.08)"
            : "0 28px 70px -15px rgba(4, 24, 30, 0.55)",
        }}
      >
        {/* Left Panel: Brand + Switcher + Auth Form */}
        <div className="lg:col-span-6 flex flex-col justify-center px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-11">
          <div className="mx-auto w-full max-w-sm">
            {/* Brand Header */}
            <div className="flex flex-col items-center text-center">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex size-10 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: isDark ? "#161D2B" : "#080B11",
                    color: "#F1F5F9",
                    border: "1px solid rgba(20, 184, 166, 0.28)",
                  }}
                >
                  <FinTrackLogo size={24} />
                </span>
                <div className="text-left">
                  <span
                    className="block text-xl font-bold tracking-tight leading-none"
                    style={{ color: "var(--text-primary)" }}
                  >
                    FinTrack
                  </span>
                  <span
                    className="mt-1 block text-[11px] font-medium tracking-wide"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Personal Treasury
                  </span>
                </div>
              </div>

              {/* Segmented Auth Navigation (Reference Concept) */}
              {mode !== "recovery" ? (
                <div
                  className="mt-6 grid w-full grid-cols-2 gap-2"
                  role="tablist"
                  aria-label="Modo de acceso"
                >
                  <Link
                    href="/register"
                    role="tab"
                    aria-selected={mode === "register"}
                    className="btn-tactile rounded-xl py-2.5 text-center text-xs font-semibold transition-colors"
                    style={
                      mode === "register"
                        ? {
                            backgroundColor: isDark ? "#14B8A6" : "#0F172A",
                            color: isDark ? "#042F2E" : "#FFFFFF",
                          }
                        : {
                            backgroundColor: "transparent",
                            border: "1px solid var(--border-strong)",
                            color: "var(--text-primary)",
                          }
                    }
                  >
                    Crear cuenta
                  </Link>
                  <Link
                    href="/login"
                    role="tab"
                    aria-selected={mode === "login"}
                    className="btn-tactile rounded-xl py-2.5 text-center text-xs font-semibold transition-colors"
                    style={
                      mode === "login"
                        ? {
                            backgroundColor: isDark ? "#14B8A6" : "#0F172A",
                            color: isDark ? "#042F2E" : "#FFFFFF",
                          }
                        : {
                            backgroundColor: "transparent",
                            border: "1px solid var(--border-strong)",
                            color: "var(--text-primary)",
                          }
                    }
                  >
                    Iniciar sesión
                  </Link>
                </div>
              ) : null}
            </div>

            {/* Form Headline */}
            <div className="mt-7">
              <h1
                className="text-2xl font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                {title}
              </h1>
              <p
                className="mt-1.5 text-xs leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {subtitle}
              </p>
            </div>

            {/* Page-specific Form */}
            <div className="mt-6">{children}</div>
          </div>
        </div>

        {/* Right Panel: Abstract Financial Art + Floating Callout Widget (hidden on mobile) */}
        <div className="hidden lg:block lg:col-span-6 p-3.5">
          <div
            className="relative h-full min-h-[600px] w-full rounded-2xl overflow-hidden flex flex-col justify-between p-6"
            style={{
              backgroundColor: "#07131A",
              backgroundImage:
                "radial-gradient(circle at 78% 18%, rgba(20, 184, 166, 0.34) 0%, transparent 48%), radial-gradient(circle at 22% 84%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), radial-gradient(circle at 66% 74%, rgba(225, 29, 72, 0.16) 0%, transparent 42%), linear-gradient(160deg, #092028 0%, #07121A 55%, #060B11 100%)",
              border: "1px solid rgba(45, 212, 191, 0.18)",
            }}
          >
            {/* Floating Callout Widget in Top-Right Corner (Inspired by reference) */}
            <div className="relative z-10 flex justify-end">
              <div className="relative max-w-[272px]">
                <div
                  className="rounded-2xl px-5 py-4 shadow-xl backdrop-blur-md"
                  style={{
                    backgroundColor: isDark
                      ? "rgba(15, 20, 31, 0.92)"
                      : "rgba(255, 255, 255, 0.96)",
                    border: isDark
                      ? "1px solid rgba(45, 212, 191, 0.24)"
                      : "1px solid rgba(226, 232, 240, 0.9)",
                  }}
                >
                  <p
                    className="text-sm font-bold leading-snug tracking-tight"
                    style={{ color: isDark ? "#F1F5F9" : "#0B0F19" }}
                  >
                    Claridad contable para tus decisiones financieras
                  </p>
                  <p
                    className="mt-1.5 text-[11px] leading-relaxed"
                    style={{ color: isDark ? "#CBD5E1" : "#334155" }}
                  >
                    Visualiza tu flujo de caja, categorías y balance acumulado en
                    tiempo real.
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -top-2.5 -right-2.5 flex size-8 items-center justify-center rounded-full shadow-lg"
                  style={{
                    backgroundColor: "#0F766E",
                    color: "#FFFFFF",
                    border: isDark
                      ? "2px solid #07131A"
                      : "2px solid #FFFFFF",
                  }}
                >
                  <TrendUp size={15} weight="bold" />
                </span>
              </div>
            </div>

            {/* Abstract Financial Candlestick & Trend Curve Illustration (Pure SVG) */}
            <div className="relative z-10 my-auto py-4">
              <svg
                viewBox="0 0 460 340"
                className="w-full h-auto"
                role="img"
                aria-label="Ilustración abstracta de velas financieras y tendencia de balance en crecimiento"
              >
                <title>Evolución financiera FinTrack</title>
                <defs>
                  <linearGradient
                    id="authTrendFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.32" />
                    <stop offset="75%" stopColor="#10B981" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#07131A" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient
                    id="authTrendStroke"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="0"
                  >
                    <stop offset="0%" stopColor="#14B8A6" />
                    <stop offset="55%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#6EE7B7" />
                  </linearGradient>
                </defs>

                {/* Subtle Horizontal & Vertical Analytical Grid */}
                {[70, 130, 190, 250, 310].map((y) => (
                  <line
                    key={y}
                    x1="20"
                    y1={y}
                    x2="440"
                    y2={y}
                    stroke="#94A3B8"
                    strokeOpacity="0.14"
                    strokeDasharray="4 6"
                  />
                ))}
                {[86, 166, 246, 326, 406].map((x) => (
                  <line
                    key={x}
                    x1={x}
                    y1="40"
                    x2={x}
                    y2="310"
                    stroke="#94A3B8"
                    strokeOpacity="0.08"
                  />
                ))}

                {/* Translucent Area Under Trend Curve */}
                <path
                  d="M26 276 C 72 260, 100 242, 138 248 C 176 254, 196 206, 246 196 C 296 186, 316 172, 366 146 C 392 132, 412 114, 434 98 L 434 310 L 26 310 Z"
                  fill="url(#authTrendFill)"
                />

                {/* Japanese Candlesticks (Emerald Bullish / Crimson Bearish) */}
                {CANDLES.map((candle) => {
                  const strokeColor = candle.bullish ? "#34D399" : "#FB7185";
                  const fillColor = candle.bullish ? "#10B981" : "#E11D48";
                  return (
                    <g key={candle.x}>
                      <line
                        x1={candle.x}
                        y1={candle.wickTop}
                        x2={candle.x}
                        y2={candle.wickBot}
                        stroke={strokeColor}
                        strokeWidth="2"
                        strokeOpacity="0.75"
                        strokeLinecap="round"
                      />
                      <rect
                        x={candle.x - 8}
                        y={candle.bodyY}
                        width="16"
                        height={candle.bodyH}
                        rx="3"
                        fill={fillColor}
                        fillOpacity="0.82"
                        stroke={strokeColor}
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}

                {/* Smooth Glowing Trend Curve */}
                <path
                  d="M26 276 C 72 260, 100 242, 138 248 C 176 254, 196 206, 246 196 C 296 186, 316 172, 366 146 C 392 132, 412 114, 434 98"
                  fill="none"
                  stroke="url(#authTrendStroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Highlight Node at Peak */}
                <circle
                  cx="406"
                  cy="118"
                  r="9"
                  fill="#14B8A6"
                  fillOpacity="0.24"
                />
                <circle
                  cx="406"
                  cy="118"
                  r="4.5"
                  fill="#6EE7B7"
                  stroke="#07131A"
                  strokeWidth="2"
                />
              </svg>
            </div>

            {/* Bottom Caption Strip */}
            <div className="relative z-10 flex items-end justify-between gap-4 border-t border-white/10 pt-4">
              <div>
                <p className="text-sm font-semibold tracking-tight text-white">
                  Domina tu flujo personal
                </p>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  Ingresos, gastos y balance en Soles (PEN)
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span
                    className="size-2 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                  Ingresos
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-300">
                  <span
                    className="size-2 rounded-full bg-rose-400"
                    aria-hidden="true"
                  />
                  Gastos
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
