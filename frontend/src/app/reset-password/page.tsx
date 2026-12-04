"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LockSimple } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { Eye } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { AuthShell } from "@/components/auth/auth-shell";
import { useToast } from "@/components/ui/toast";
import { authService } from "@/services/auth-service";
import { ApiError } from "@/lib/api-client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const token = (searchParams.get("token") || "").trim();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const errors: { newPassword?: string; confirmPassword?: string } = {};

    if (!newPassword) {
      errors.newPassword = "Ingresa una nueva contraseña.";
    } else if (newPassword.length < 8) {
      errors.newPassword = "La contraseña debe tener al menos 8 caracteres.";
    } else if (newPassword.length > 128) {
      errors.newPassword = "La contraseña no puede superar los 128 caracteres.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Confirma tu nueva contraseña.";
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = "Las contraseñas no coinciden.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !token) return;

    setApiError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await authService.resetPassword({
        token,
        new_password: newPassword,
      });
      notify({
        title: "Contraseña actualizada correctamente.",
        description: "Ya puedes iniciar sesión con tu nueva contraseña.",
        variant: "success",
      });
      router.replace("/login");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "No se pudo restablecer tu contraseña. Intenta solicitar un nuevo enlace.";
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasMinLength = newPassword.length >= 8;
  const passwordsMatch =
    newPassword.length > 0 &&
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  if (!token) {
    return (
      <div className="flex flex-col gap-5">
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl p-4 text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--expense-bg)",
            border: "1px solid var(--expense-border)",
            color: "var(--expense-fg)",
          }}
        >
          <WarningCircle
            size={18}
            weight="fill"
            className="mt-0.5 shrink-0"
          />
          <div>
            <p className="font-semibold">Enlace de recuperación inválido</p>
            <p className="mt-1" style={{ color: "var(--text-primary)" }}>
              No se encontró un token válido en la URL. Solicita un nuevo enlace
              para continuar.
            </p>
          </div>
        </div>

        <Link
          href="/forgot-password"
          className="btn-tactile inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] ring-1 ring-[#14B8A6]/40 shadow-sm"
        >
          <span>Solicitar nuevo enlace</span>
          <ArrowRight size={15} weight="bold" />
        </Link>

        <div
          className="border-t pt-4 text-center text-xs"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 font-semibold hover:underline"
            style={{ color: "var(--brand-accent)" }}
          >
            <ArrowLeft size={14} weight="bold" />
            <span>Volver al inicio de sesión</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {apiError ? (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-2 rounded-xl p-3.5 text-xs"
          style={{
            backgroundColor: "var(--expense-bg)",
            border: "1px solid var(--expense-border)",
            color: "var(--expense-fg)",
          }}
        >
          <div className="flex items-start gap-2.5">
            <WarningCircle
              size={18}
              weight="fill"
              className="mt-0.5 shrink-0"
            />
            <span>{apiError}</span>
          </div>
          <Link
            href="/forgot-password"
            className="ml-7 inline-flex items-center gap-1 text-[11px] font-semibold underline"
            style={{ color: "var(--expense-fg)" }}
          >
            <span>Solicitar un nuevo enlace de recuperación</span>
            <ArrowRight size={12} weight="bold" />
          </Link>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
        {/* Nueva contraseña */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="reset-new-password"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Nueva contraseña
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            >
              <LockSimple size={16} weight="duotone" />
            </span>
            <input
              id="reset-new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              disabled={isSubmitting}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    newPassword: undefined,
                  }));
                }
              }}
              placeholder="Mínimo 8 caracteres"
              aria-invalid={Boolean(fieldErrors.newPassword)}
              className="w-full rounded-xl pl-10 pr-10 py-2.5 text-xs transition-colors disabled:opacity-60"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  fieldErrors.newPassword
                    ? "var(--expense-fg)"
                    : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              title={
                showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1"
              style={{ color: "var(--text-secondary)" }}
            >
              {showPassword ? (
                <EyeSlash size={16} alt="Ocultar contraseña" />
              ) : (
                <Eye size={16} alt="Mostrar contraseña" />
              )}
            </button>
          </div>
          {fieldErrors.newPassword ? (
            <p
              className="text-[11px] font-medium"
              style={{ color: "var(--expense-fg)" }}
            >
              {fieldErrors.newPassword}
            </p>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px]">
              <CheckCircle
                size={13}
                weight={hasMinLength ? "fill" : "regular"}
                style={{
                  color: hasMinLength
                    ? "var(--income-fg)"
                    : "var(--text-muted)",
                }}
              />
              <span
                style={{
                  color: hasMinLength
                    ? "var(--income-fg)"
                    : "var(--text-muted)",
                }}
              >
                Mínimo 8 caracteres
              </span>
            </div>
          )}
        </div>

        {/* Confirmar contraseña */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="reset-confirm-password"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Confirmar contraseña
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            >
              <LockSimple size={16} weight="duotone" />
            </span>
            <input
              id="reset-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              disabled={isSubmitting}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    confirmPassword: undefined,
                  }));
                }
              }}
              placeholder="Repite tu nueva contraseña"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              className="w-full rounded-xl pl-10 pr-3.5 py-2.5 text-xs transition-colors disabled:opacity-60"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  fieldErrors.confirmPassword
                    ? "var(--expense-fg)"
                    : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
          </div>
          {fieldErrors.confirmPassword ? (
            <p
              className="text-[11px] font-medium"
              style={{ color: "var(--expense-fg)" }}
            >
              {fieldErrors.confirmPassword}
            </p>
          ) : passwordsMatch ? (
            <p
              className="flex items-center gap-1 text-[11px] font-medium"
              style={{ color: "var(--income-fg)" }}
            >
              <CheckCircle size={13} weight="fill" />
              <span>Las contraseñas coinciden</span>
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-tactile mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] ring-1 ring-[#14B8A6]/40 shadow-sm disabled:opacity-60"
        >
          {isSubmitting ? (
            <span>Actualizando contraseña...</span>
          ) : (
            <>
              <span>Restablecer contraseña</span>
              <ArrowRight size={15} weight="bold" />
            </>
          )}
        </button>
      </form>

      <div
        className="mt-6 border-t pt-5 text-center text-xs"
        style={{
          borderColor: "var(--border-subtle)",
          color: "var(--text-secondary)",
        }}
      >
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-semibold hover:underline"
          style={{ color: "var(--brand-accent)" }}
        >
          <ArrowLeft size={14} weight="bold" />
          <span>Volver al inicio de sesión</span>
        </Link>
      </div>
    </>
  );
}

function ResetPasswordFallback() {
  return (
    <div className="flex flex-col gap-4 animate-pulse" aria-hidden="true">
      <div
        className="h-10 w-full rounded-xl"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      />
      <div
        className="h-10 w-full rounded-xl"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      />
      <div
        className="h-11 w-full rounded-xl"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      mode="recovery"
      title="Restablecer contraseña"
      subtitle="Elige una nueva contraseña segura para recuperar el acceso a tu cuenta."
    >
      <Suspense fallback={<ResetPasswordFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
