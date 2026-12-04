"use client";

import React, { useEffect, useState } from "react";
import { UserCircle } from "@phosphor-icons/react/dist/ssr/UserCircle";
import { Sun } from "@phosphor-icons/react/dist/ssr/Sun";
import { Moon } from "@phosphor-icons/react/dist/ssr/Moon";
import { Sliders } from "@phosphor-icons/react/dist/ssr/Sliders";
import { LockKey } from "@phosphor-icons/react/dist/ssr/LockKey";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { Eye } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import { useToast } from "@/components/ui/toast";
import { authService } from "@/services/auth-service";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import type { DateRangePreset } from "@/types/api";

interface PasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme, preferences, updatePreferences } = useTheme();
  const { notify } = useToast();

  const [displayName, setDisplayName] = useState(preferences.displayName || "");

  // Estado del formulario de cambio de contraseña
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
  const [passwordApiError, setPasswordApiError] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  useEffect(() => {
    setDisplayName(preferences.displayName || "");
  }, [preferences.displayName]);

  const handleSaveProfilePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    updatePreferences({ displayName: displayName.trim() });
    notify({
      title: "Perfil actualizado",
      description: "Tu nombre visible se ha guardado correctamente.",
      variant: "success",
    });
  };

  const validatePasswordForm = (): boolean => {
    const errors: PasswordErrors = {};

    if (!currentPassword) {
      errors.currentPassword = "Ingresa tu contraseña actual.";
    }
    if (!newPassword) {
      errors.newPassword = "Ingresa una nueva contraseña.";
    } else if (newPassword.length < 8) {
      errors.newPassword =
        "La nueva contraseña debe tener al menos 8 caracteres.";
    } else if (newPassword === currentPassword) {
      errors.newPassword =
        "La nueva contraseña debe ser diferente a la actual.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Confirma tu nueva contraseña.";
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = "Las contraseñas no coinciden.";
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordApiError(null);
    if (!validatePasswordForm()) return;

    setIsUpdatingPassword(true);
    try {
      const res = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});

      notify({
        title: "Contraseña actualizada",
        description: res.message || "Tu contraseña se cambió correctamente.",
        variant: "success",
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo actualizar tu contraseña. Intenta nuevamente.";
      setPasswordApiError(msg);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1
          className="text-xl sm:text-2xl font-bold tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          Configuración
        </h1>
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--text-secondary)" }}
        >
          Administra los datos de tu perfil, tu contraseña y las preferencias de
          tu espacio de trabajo
        </p>
      </div>

      {/* 1. Perfil del Usuario */}
      <section className="surface-card rounded-2xl p-6">
        <div className="flex items-center gap-3 border-b pb-4">
          <UserCircle
            size={22}
            weight="duotone"
            style={{ color: "var(--brand-accent)" }}
          />
          <div>
            <h2
              className="text-sm font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Datos del perfil
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Información asociada a tu cuenta de FinTrack
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="surface-elevated rounded-xl p-3.5">
            <span
              className="text-[11px] font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              Correo electrónico
            </span>
            <p
              className="mt-1 text-xs font-semibold truncate"
              style={{ color: "var(--text-primary)" }}
            >
              {user?.email || "Cargando..."}
            </p>
          </div>

          <div className="surface-elevated rounded-xl p-3.5">
            <span
              className="text-[11px] font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              Estado de la cuenta
            </span>
            <p
              className="mt-1 flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: "var(--income-fg)" }}
            >
              <CheckCircle size={14} weight="fill" />
              <span>{user?.is_active ? "Activa" : "Inactiva"}</span>
            </p>
          </div>

          <div className="surface-elevated rounded-xl p-3.5">
            <span
              className="text-[11px] font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              Miembro desde
            </span>
            <p
              className="mt-1 text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              {user?.created_at ? formatDateTime(user.created_at) : "—"}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveProfilePreferences}
          className="mt-5 flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1 flex flex-col gap-1.5">
            <label
              htmlFor="settings-display-name"
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Nombre visible
            </label>
            <input
              id="settings-display-name"
              type="text"
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ej. Sebastián Reyes"
              className="w-full rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>
          <button
            type="submit"
            className="btn-tactile rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: "var(--brand-primary)",
              color: "var(--brand-primary-fg)",
            }}
          >
            Guardar nombre
          </button>
        </form>
      </section>

      {/* 2. Apariencia, Periodo Predeterminado y Densidad de Tablas */}
      <section className="surface-card rounded-2xl p-6">
        <div className="flex items-center gap-3 border-b pb-4">
          <Sliders
            size={22}
            weight="duotone"
            style={{ color: "var(--brand-accent)" }}
          />
          <div>
            <h2
              className="text-sm font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Preferencias de interfaz
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Personaliza el tema visual, el periodo por defecto y la densidad de
              las tablas
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-6">
          {/* Theme Cards */}
          <div>
            <span
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Tema de color
            </span>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className="btn-tactile flex items-center justify-between rounded-xl p-4 text-left"
                style={{
                  backgroundColor:
                    theme === "light"
                      ? "var(--brand-accent-subtle)"
                      : "var(--bg-elevated)",
                  border: `1px solid ${
                    theme === "light"
                      ? "var(--brand-accent)"
                      : "var(--border-subtle)"
                  }`,
                }}
              >
                <div className="flex items-center gap-3">
                  <Sun
                    size={20}
                    weight="duotone"
                    style={{ color: "var(--brand-accent)" }}
                  />
                  <div>
                    <p
                      className="text-xs font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Modo claro
                    </p>
                    <p
                      className="mt-0.5 text-[11px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Superficie clara de alto contraste para ambientes
                      iluminados
                    </p>
                  </div>
                </div>
                {theme === "light" ? (
                  <CheckCircle
                    size={18}
                    weight="fill"
                    style={{ color: "var(--brand-accent)" }}
                  />
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setTheme("dark")}
                className="btn-tactile flex items-center justify-between rounded-xl p-4 text-left"
                style={{
                  backgroundColor:
                    theme === "dark"
                      ? "var(--brand-accent-subtle)"
                      : "var(--bg-elevated)",
                  border: `1px solid ${
                    theme === "dark"
                      ? "var(--brand-accent)"
                      : "var(--border-subtle)"
                  }`,
                }}
              >
                <div className="flex items-center gap-3">
                  <Moon
                    size={20}
                    weight="duotone"
                    style={{ color: "var(--brand-accent)" }}
                  />
                  <div>
                    <p
                      className="text-xs font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Modo oscuro
                    </p>
                    <p
                      className="mt-0.5 text-[11px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Acabado carbón de baja fatiga visual para análisis
                      prolongado
                    </p>
                  </div>
                </div>
                {theme === "dark" ? (
                  <CheckCircle
                    size={18}
                    weight="fill"
                    style={{ color: "var(--brand-accent)" }}
                  />
                ) : null}
              </button>
            </div>
          </div>

          {/* Default Period & Table Density */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-5">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-default-period"
                className="text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Periodo predeterminado
              </label>
              <select
                id="settings-default-period"
                value={preferences.defaultPeriod}
                onChange={(e) => {
                  updatePreferences({
                    defaultPeriod: e.target.value as DateRangePreset,
                  });
                  notify({
                    title: "Periodo predeterminado guardado",
                    variant: "info",
                  });
                }}
                className="w-full rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  border: "1px solid var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="7d">Últimos 7 días</option>
                <option value="30d">Últimos 30 días</option>
                <option value="this_month">Este mes</option>
                <option value="last_month">Mes anterior</option>
                <option value="all">Todo el historial</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span
                className="text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Densidad de tablas
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updatePreferences({ compactTables: false })}
                  className="btn-tactile rounded-xl py-2.5 px-3 text-xs font-semibold"
                  style={
                    !preferences.compactTables
                      ? {
                          backgroundColor: "var(--brand-accent-subtle)",
                          color: "var(--brand-accent)",
                          border: "1px solid var(--brand-accent)",
                        }
                      : {
                          backgroundColor: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  Estándar
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ compactTables: true })}
                  className="btn-tactile rounded-xl py-2.5 px-3 text-xs font-semibold"
                  style={
                    preferences.compactTables
                      ? {
                          backgroundColor: "var(--brand-accent-subtle)",
                          color: "var(--brand-accent)",
                          border: "1px solid var(--brand-accent)",
                        }
                      : {
                          backgroundColor: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  Compacta
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Cambiar Contraseña */}
      <section className="surface-card rounded-2xl p-6">
        <div className="flex items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3">
            <LockKey
              size={22}
              weight="duotone"
              style={{ color: "var(--brand-accent)" }}
            />
            <div>
              <h2
                className="text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Cambiar contraseña
              </h2>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Actualiza tu clave de acceso para mantener protegida tu cuenta
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            aria-label={
              showPasswords ? "Ocultar contraseñas" : "Mostrar contraseñas"
            }
            title={
              showPasswords ? "Ocultar contraseñas" : "Mostrar contraseñas"
            }
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: "var(--text-secondary)",
            }}
          >
            {showPasswords ? (
              <>
                <EyeSlash size={15} alt="Ocultar contraseñas" />
                <span className="hidden sm:inline">Ocultar</span>
              </>
            ) : (
              <>
                <Eye size={15} alt="Mostrar contraseñas" />
                <span className="hidden sm:inline">Mostrar</span>
              </>
            )}
          </button>
        </div>

        {passwordApiError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-xs"
            style={{
              backgroundColor: "var(--expense-bg)",
              border: "1px solid var(--expense-border)",
              color: "var(--expense-fg)",
            }}
          >
            <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0" />
            <span className="font-medium">{passwordApiError}</span>
          </div>
        ) : null}

        <form
          onSubmit={(e) => void handleChangePassword(e)}
          noValidate
          className="mt-5 flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="settings-current-password"
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Contraseña actual
            </label>
            <input
              id="settings-current-password"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (passwordErrors.currentPassword) {
                  setPasswordErrors((prev) => ({
                    ...prev,
                    currentPassword: undefined,
                  }));
                }
              }}
              placeholder="Ingresa tu contraseña actual"
              aria-invalid={Boolean(passwordErrors.currentPassword)}
              className="w-full rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  passwordErrors.currentPassword
                    ? "var(--expense-fg)"
                    : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
            {passwordErrors.currentPassword ? (
              <p
                className="text-[11px] font-medium"
                style={{ color: "var(--expense-fg)" }}
              >
                {passwordErrors.currentPassword}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-new-password"
                className="text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Nueva contraseña
              </label>
              <input
                id="settings-new-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (passwordErrors.newPassword) {
                    setPasswordErrors((prev) => ({
                      ...prev,
                      newPassword: undefined,
                    }));
                  }
                }}
                placeholder="Mínimo 8 caracteres"
                aria-invalid={Boolean(passwordErrors.newPassword)}
                className="w-full rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  border: `1px solid ${
                    passwordErrors.newPassword
                      ? "var(--expense-fg)"
                      : "var(--border-strong)"
                  }`,
                  color: "var(--text-primary)",
                }}
              />
              {passwordErrors.newPassword ? (
                <p
                  className="text-[11px] font-medium"
                  style={{ color: "var(--expense-fg)" }}
                >
                  {passwordErrors.newPassword}
                </p>
              ) : (
                <p
                  className="text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Usa al menos 8 caracteres combinando letras y números.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-confirm-password"
                className="text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Confirmar nueva contraseña
              </label>
              <input
                id="settings-confirm-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (passwordErrors.confirmPassword) {
                    setPasswordErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }));
                  }
                }}
                placeholder="Repite tu nueva contraseña"
                aria-invalid={Boolean(passwordErrors.confirmPassword)}
                className="w-full rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  border: `1px solid ${
                    passwordErrors.confirmPassword
                      ? "var(--expense-fg)"
                      : "var(--border-strong)"
                  }`,
                  color: "var(--text-primary)",
                }}
              />
              {passwordErrors.confirmPassword ? (
                <p
                  className="text-[11px] font-medium"
                  style={{ color: "var(--expense-fg)" }}
                >
                  {passwordErrors.confirmPassword}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="btn-tactile rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              style={{
                backgroundColor: "var(--brand-primary)",
                color: "var(--brand-primary-fg)",
              }}
            >
              {isUpdatingPassword
                ? "Actualizando contraseña..."
                : "Actualizar contraseña"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
