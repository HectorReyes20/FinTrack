"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "@phosphor-icons/react/dist/ssr/User";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/ssr/EnvelopeSimple";
import { LockSimple } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { Eye } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { AuthShell } from "@/components/auth/auth-shell";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const errors: {
      name?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    if (!name.trim()) {
      errors.name = "Ingresa tu nombre para personalizar tu perfil.";
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = "Ingresa tu correo electrónico.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Ingresa un correo electrónico válido.";
    }

    if (!password) {
      errors.password = "Ingresa una contraseña.";
    } else if (password.length < 8) {
      errors.password = "La contraseña debe tener al menos 8 caracteres.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Confirma tu contraseña.";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Las contraseñas no coinciden.";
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
      await register({
        email: email.trim(),
        password,
        displayName: name.trim(),
      });
      notify({
        title: "Cuenta creada con éxito",
        description: "Tu espacio financiero personal está listo.",
        variant: "success",
      });
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "No se pudo crear la cuenta. Intenta nuevamente.";
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasMinLength = password.length >= 8;
  const passwordsMatch =
    password.length > 0 &&
    confirmPassword.length > 0 &&
    password === confirmPassword;

  return (
    <AuthShell
      mode="register"
      title="Crea tu cuenta"
      subtitle="Comienza a organizar tus ingresos, gastos y balance en minutos."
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
        className="flex flex-col gap-3.5"
      >
        {/* Nombre completo */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="register-name"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Nombre completo
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            >
              <User size={16} weight="duotone" />
            </span>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              placeholder="Ej. Sebastián Reyes"
              aria-invalid={Boolean(fieldErrors.name)}
              className="w-full rounded-xl pl-10 pr-3.5 py-2.5 text-xs transition-colors"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: `1px solid ${
                  fieldErrors.name
                    ? "var(--expense-fg)"
                    : "var(--border-strong)"
                }`,
                color: "var(--text-primary)",
              }}
            />
          </div>
          {fieldErrors.name ? (
            <p
              className="text-[11px] font-medium"
              style={{ color: "var(--expense-fg)" }}
            >
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        {/* Correo electrónico */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="register-email"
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
              id="register-email"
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
          <label
            htmlFor="register-password"
            className="text-xs font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Contraseña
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
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Mínimo 8 caracteres"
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
            htmlFor="register-confirm-password"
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
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    confirmPassword: undefined,
                  }));
                }
              }}
              placeholder="Repite tu contraseña"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              className="w-full rounded-xl pl-10 pr-3.5 py-2.5 text-xs transition-colors"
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

        {/* CTA Crear cuenta */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-tactile mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] ring-1 ring-[#14B8A6]/40 shadow-sm disabled:opacity-60"
        >
          {isSubmitting ? (
            <span>Creando cuenta...</span>
          ) : (
            <>
              <span>Crear cuenta</span>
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
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="font-semibold hover:underline"
          style={{ color: "var(--brand-accent)" }}
        >
          Inicia sesión
        </Link>
      </div>
    </AuthShell>
  );
}
