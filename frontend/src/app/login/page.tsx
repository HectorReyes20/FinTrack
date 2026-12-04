"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/ssr/EnvelopeSimple";
import { LockSimple } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { Eye } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { AuthShell } from "@/components/auth/auth-shell";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { notify } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = "Ingresa tu correo electrónico.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Ingresa un correo electrónico con formato válido.";
    }

    if (!password) {
      errors.password = "Ingresa tu contraseña.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      notify({
        title: "Sesión iniciada",
        description: "Bienvenido de vuelta a tu panel financiero.",
        variant: "success",
      });
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "No se pudo iniciar sesión. Intenta nuevamente.";
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      mode="login"
      title="Bienvenido de nuevo"
      subtitle="Ingresa tus credenciales para acceder a tu panel financiero."
    >
      {apiError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl p-3.5 text-xs"
          style={{
            backgroundColor: "var(--expense-bg)",
            border: "1px solid var(--expense-border)",
            color: "var(--expense-fg)",
          }}
        >
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
          <span>{apiError}</span>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
        {/* Correo electrónico */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Correo electrónico
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            >
              <EnvelopeSimple size={16} weight="duotone" />
            </span>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder="nombre@correo.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className="w-full rounded-xl pl-10 pr-3.5 py-2.5 text-xs transition-colors"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  fieldErrors.email
                    ? "var(--expense-fg)"
                    : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
          </div>
          {fieldErrors.email ? (
            <p
              className="text-[11px] font-medium"
              style={{ color: "var(--expense-fg)" }}
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        {/* Contraseña */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Contraseña
            </label>
            <Link
              href="/forgot-password"
              className="text-[11px] font-semibold hover:underline"
              style={{ color: "var(--brand-accent)" }}
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            >
              <LockSimple size={16} weight="duotone" />
            </span>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Ingresa tu contraseña"
              aria-invalid={Boolean(fieldErrors.password)}
              className="w-full rounded-xl pl-10 pr-10 py-2.5 text-xs transition-colors"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  fieldErrors.password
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
          {fieldErrors.password ? (
            <p
              className="text-[11px] font-medium"
              style={{ color: "var(--expense-fg)" }}
            >
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        {/* CTA Iniciar sesión (Teal alto contraste WCAG AA con texto blanco) */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-tactile mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] ring-1 ring-[#14B8A6]/40 shadow-sm disabled:opacity-60"
        >
          {isSubmitting ? (
            <span>Iniciando sesión...</span>
          ) : (
            <>
              <span>Iniciar sesión</span>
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
        ¿No tienes cuenta?{" "}
        <Link
          href="/register"
          className="font-semibold hover:underline"
          style={{ color: "var(--brand-accent)" }}
        >
          Regístrate
        </Link>
      </div>
    </AuthShell>
  );
}
