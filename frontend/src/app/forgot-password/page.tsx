"use client";

import React, { useState } from "react";
import Link from "next/link";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/ssr/EnvelopeSimple";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { AuthShell } from "@/components/auth/auth-shell";
import { authService } from "@/services/auth-service";
import { ApiError } from "@/lib/api-client";

const NEUTRAL_CONFIRMATION_MESSAGE =
  "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const validate = (): boolean => {
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError("Ingresa tu correo electrónico.");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError("Ingresa un correo electrónico con formato válido.");
      return false;
    }
    setFieldError(null);
    return true;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setApiError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setIsSubmitted(true);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "No se pudo procesar tu solicitud. Verifica tu conexión e intenta nuevamente.";
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      mode="recovery"
      title="Recuperar contraseña"
      subtitle="Ingresa el correo asociado a tu cuenta y te enviaremos un enlace temporal para restablecer tu acceso."
    >
      {isSubmitted ? (
        <div className="flex flex-col gap-5">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl p-4 text-xs leading-relaxed"
            style={{
              backgroundColor: "var(--income-bg)",
              border: "1px solid var(--income-border)",
              color: "var(--income-fg)",
            }}
          >
            <CheckCircle
              size={18}
              weight="fill"
              className="mt-0.5 shrink-0"
            />
            <div>
              <p className="font-semibold">Revisa tu bandeja de entrada</p>
              <p
                className="mt-1"
                style={{ color: "var(--text-primary)" }}
              >
                {NEUTRAL_CONFIRMATION_MESSAGE}
              </p>
              <p
                className="mt-1.5 text-[11px]"
                style={{ color: "var(--text-secondary)" }}
              >
                El enlace será válido durante 60 minutos y solo puede utilizarse
                una vez.
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="btn-tactile inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] ring-1 ring-[#14B8A6]/40 shadow-sm"
          >
            <ArrowLeft size={15} weight="bold" />
            <span>Volver a iniciar sesión</span>
          </Link>
        </div>
      ) : (
        <>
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
              <WarningCircle
                size={18}
                weight="fill"
                className="mt-0.5 shrink-0"
              />
              <span>{apiError}</span>
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="forgot-email"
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
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldError) setFieldError(null);
                  }}
                  placeholder="nombre@correo.com"
                  aria-invalid={Boolean(fieldError)}
                  className="w-full rounded-xl pl-10 pr-3.5 py-2.5 text-xs transition-colors disabled:opacity-60"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    border: `1px solid ${
                      fieldError
                        ? "var(--expense-fg)"
                        : "var(--border-strong)"
                    }`,
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              {fieldError ? (
                <p
                  className="text-[11px] font-medium"
                  style={{ color: "var(--expense-fg)" }}
                >
                  {fieldError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-tactile mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] ring-1 ring-[#14B8A6]/40 shadow-sm disabled:opacity-60"
            >
              {isSubmitting ? (
                <span>Enviando enlace...</span>
              ) : (
                <>
                  <span>Enviar enlace</span>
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
      )}
    </AuthShell>
  );
}
