import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getBackendBaseUrl,
} from "@/lib/server-api";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    const backendUrl = getBackendBaseUrl();

    // Enviar únicamente { email, password } respetando ConfigDict(extra="forbid") en UserCreate
    const registerRes = await fetch(`${backendUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    const registerData = await registerRes.json().catch(() => ({}));

    if (!registerRes.ok) {
      return NextResponse.json(
        {
          detail:
            registerData?.detail || "No se pudo completar el registro del usuario.",
        },
        { status: registerRes.status }
      );
    }

    // Iniciar sesión automáticamente tras el registro exitoso para establecer cookie HttpOnly
    const loginRes = await fetch(`${backendUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    if (loginRes.ok) {
      const loginData = await loginRes.json().catch(() => ({}));
      if (loginData?.access_token) {
        const cookieStore = await cookies();
        cookieStore.set(
          AUTH_COOKIE_NAME,
          loginData.access_token,
          getAuthCookieOptions()
        );
      }
    }

    return NextResponse.json({ user: registerData }, { status: 201 });
  } catch {
    return NextResponse.json(
      {
        detail:
          "No se pudo conectar con el servidor FinTrack API. Verifica que FastAPI esté ejecutándose.",
      },
      { status: 503 }
    );
  }
}
