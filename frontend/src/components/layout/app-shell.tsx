"use client";

import React, { Suspense, lazy, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";

type LazyIconProps = {
  size?: number;
  weight?: "regular" | "duotone" | "fill" | "bold";
  alt?: string;
  style?: React.CSSProperties;
};

type LazyIconComponent = React.LazyExoticComponent<
  React.ComponentType<LazyIconProps>
>;

const LazyChartPieSlice = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/ChartPieSlice").then((mod) => ({
    default: mod.ChartPieSlice,
  }))
);
const LazyArrowsLeftRight = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/ArrowsLeftRight").then((mod) => ({
    default: mod.ArrowsLeftRight,
  }))
);
const LazyTag = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/Tag").then((mod) => ({
    default: mod.Tag,
  }))
);
const LazyChartLineUp = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/ChartLineUp").then((mod) => ({
    default: mod.ChartLineUp,
  }))
);
const LazyGearSix = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/GearSix").then((mod) => ({
    default: mod.GearSix,
  }))
);
const LazySignOut = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/SignOut").then((mod) => ({
    default: mod.SignOut,
  }))
);
const LazySun = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/Sun").then((mod) => ({
    default: mod.Sun,
  }))
);
const LazyMoon = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/Moon").then((mod) => ({
    default: mod.Moon,
  }))
);
const LazyList = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/List").then((mod) => ({
    default: mod.List,
  }))
);
const LazyX = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/X").then((mod) => ({
    default: mod.X,
  }))
);
const LazyCaretRight = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/CaretRight").then((mod) => ({
    default: mod.CaretRight,
  }))
);
const LazyWallet = lazy(() =>
  import("@phosphor-icons/react/dist/ssr/Wallet").then((mod) => ({
    default: mod.Wallet,
  }))
);

function DeferredIcon({
  icon: Icon,
  size = 18,
  weight,
  alt,
  style,
}: {
  icon: LazyIconComponent;
} & LazyIconProps) {
  return (
    <Suspense
      fallback={
        <span
          className="inline-block shrink-0"
          style={{ width: size, height: size }}
          aria-hidden="true"
        />
      }
    >
      <Icon size={size} weight={weight} alt={alt} style={style} />
    </Suspense>
  );
}

interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: LazyIconComponent;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Resumen",
    description: "Vista general, flujo de caja y métricas clave",
    icon: LazyChartPieSlice,
  },
  {
    href: "/dashboard/transactions",
    label: "Transacciones",
    description: "Registro, filtrado y control de ingresos y gastos",
    icon: LazyArrowsLeftRight,
  },
  {
    href: "/dashboard/categories",
    label: "Categorías",
    description: "Clasificación personalizada de movimientos",
    icon: LazyTag,
  },
  {
    href: "/dashboard/reports",
    label: "Reportes",
    description: "Análisis consolidado y distribución porcentual",
    icon: LazyChartLineUp,
  },
  {
    href: "/dashboard/settings",
    label: "Configuración",
    description: "Perfil, preferencias visuales y sesión",
    icon: LazyGearSix,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { theme, toggleTheme, preferences } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isTabletUp, setIsTabletUp] = useState(false);

  useEffect(() => {
    const desktopMq = window.matchMedia("(min-width: 1024px)");
    const tabletMq = window.matchMedia("(min-width: 768px)");

    setIsDesktop(desktopMq.matches);
    setIsTabletUp(tabletMq.matches);

    const onDesktopChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    const onTabletChange = (e: MediaQueryListEvent) => setIsTabletUp(e.matches);

    desktopMq.addEventListener("change", onDesktopChange);
    tabletMq.addEventListener("change", onTabletChange);
    return () => {
      desktopMq.removeEventListener("change", onDesktopChange);
      tabletMq.removeEventListener("change", onTabletChange);
    };
  }, []);

  const currentSection =
    NAV_ITEMS.find((item) =>
      item.href === "/dashboard"
        ? pathname === "/dashboard"
        : pathname.startsWith(item.href)
    ) || NAV_ITEMS[0];

  const userDisplayName =
    preferences.displayName?.trim() ||
    (user?.email ? user.email.split("@")[0] : "Usuario");

  const userInitial = userDisplayName.charAt(0).toUpperCase() || "F";

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row">
      {/* Sidebar Desktop: solo monta su árbol DOM y sus iconos en >= 1024px para reducir DOM/CPU en móvil */}
      <aside
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderRight: "1px solid var(--border-subtle)",
        }}
        aria-label="Navegación principal"
      >
        {isDesktop ? (
          <>
            {/* Brand Header */}
            <div className="flex h-16 items-center justify-between px-5 border-b">
              <Link
                href="/dashboard"
                className="flex items-center gap-2.5 focus:outline-none"
              >
                <div
                  className="flex size-8 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: "var(--brand-primary)",
                    color: "var(--brand-primary-fg)",
                  }}
                >
                  <DeferredIcon icon={LazyWallet} size={18} weight="fill" />
                </div>
                <div className="flex flex-col">
                  <span
                    className="text-sm font-bold tracking-tight leading-none"
                    style={{ color: "var(--text-primary)" }}
                  >
                    FinTrack
                  </span>
                  <span
                    className="mt-0.5 text-[10px] font-medium"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Personal Treasury
                  </span>
                </div>
              </Link>
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold"
                style={{
                  backgroundColor: "var(--brand-accent-subtle)",
                  color: "var(--brand-accent)",
                }}
              >
                PEN S/
              </span>
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 px-3 py-5 flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="btn-tactile flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-colors"
                    style={
                      isActive
                        ? {
                            backgroundColor: "var(--brand-accent-subtle)",
                            color: "var(--brand-accent)",
                            fontWeight: 600,
                          }
                        : {
                            color: "var(--text-secondary)",
                          }
                    }
                  >
                    <DeferredIcon
                      icon={item.icon}
                      size={18}
                      weight={isActive ? "fill" : "duotone"}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* User Profile Footer */}
            <div
              className="p-3.5 border-t flex flex-col gap-2.5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-3 px-2 py-1">
                <div
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: "var(--brand-accent-subtle)",
                    color: "var(--brand-accent)",
                  }}
                >
                  {userInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {userDisplayName}
                  </p>
                  <p
                    className="truncate text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {user?.email || "Sesión activa"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="btn-tactile flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                <DeferredIcon icon={LazySignOut} size={15} weight="bold" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </>
        ) : null}
      </aside>

      {/* Mobile Navigation Drawer (montado únicamente bajo demanda al abrir) */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            className="fixed inset-y-0 left-0 z-10 flex w-72 flex-col"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderRight: "1px solid var(--border-subtle)",
            }}
          >
            <div className="flex h-16 items-center justify-between px-5 border-b">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex size-8 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: "var(--brand-primary)",
                    color: "var(--brand-primary-fg)",
                  }}
                >
                  <DeferredIcon icon={LazyWallet} size={18} weight="fill" />
                </div>
                <span
                  className="text-sm font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  FinTrack
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                title="Cerrar menú"
                className="rounded-lg p-1.5"
                style={{ color: "var(--text-secondary)" }}
              >
                <DeferredIcon
                  icon={LazyX}
                  size={18}
                  weight="bold"
                  alt="Cerrar menú"
                />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium"
                    style={
                      isActive
                        ? {
                            backgroundColor: "var(--brand-accent-subtle)",
                            color: "var(--brand-accent)",
                            fontWeight: 600,
                          }
                        : {
                            color: "var(--text-secondary)",
                          }
                    }
                  >
                    <DeferredIcon
                      icon={item.icon}
                      size={18}
                      weight={isActive ? "fill" : "duotone"}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void logout();
                }}
                className="btn-tactile flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                <DeferredIcon icon={LazySignOut} size={15} weight="bold" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Header */}
        <header
          className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 backdrop-blur-md"
          style={{
            backgroundColor:
              theme === "dark"
                ? "rgba(15, 20, 31, 0.85)"
                : "rgba(255, 255, 255, 0.85)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              title="Abrir menú de navegación"
              className="btn-tactile rounded-xl p-2 lg:hidden"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-primary)",
              }}
            >
              <DeferredIcon
                icon={LazyList}
                size={18}
                weight="bold"
                alt="Abrir menú de navegación"
              />
            </button>

            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-xs"
              >
                {isTabletUp ? (
                  <span className="hidden md:inline-flex items-center gap-1.5">
                    <Link
                      href="/dashboard"
                      className="font-medium hover:underline"
                      style={{ color: "var(--text-muted)" }}
                    >
                      FinTrack
                    </Link>
                    <DeferredIcon
                      icon={LazyCaretRight}
                      size={12}
                      style={{ color: "var(--text-muted)" }}
                    />
                  </span>
                ) : null}
                <span
                  className="font-semibold truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  {currentSection.label}
                </span>
              </nav>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
              }
              title={
                theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
              }
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {theme === "dark" ? (
                <>
                  <DeferredIcon
                    icon={LazySun}
                    size={15}
                    weight="duotone"
                    alt="Cambiar a modo claro"
                  />
                  <span className="hidden md:block">Claro</span>
                </>
              ) : (
                <>
                  <DeferredIcon
                    icon={LazyMoon}
                    size={15}
                    weight="duotone"
                    alt="Cambiar a modo oscuro"
                  />
                  <span className="hidden md:block">Oscuro</span>
                </>
              )}
            </button>

            {/* User Badge in Header */}
            <Link
              href="/dashboard/settings"
              className="btn-tactile flex items-center gap-2 rounded-xl px-2.5 py-1.5"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
              }}
              aria-label={`Configuración de cuenta de ${userDisplayName}`}
              title="Configuración de cuenta"
            >
              <div
                className="flex size-6 items-center justify-center rounded-full text-[11px] font-bold"
                style={{
                  backgroundColor: "var(--brand-accent-subtle)",
                  color: "var(--brand-accent)",
                }}
              >
                {userInitial}
              </div>
              {isTabletUp ? (
                <span
                  className="hidden md:block max-w-[130px] truncate text-xs font-medium"
                  style={{ color: "var(--text-primary)" }}
                >
                  {userDisplayName}
                </span>
              ) : null}
            </Link>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
