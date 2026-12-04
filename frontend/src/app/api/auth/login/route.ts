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
    const loginRes = await fetch(`${backendUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    const loginData = await loginRes.json().catch(() => ({}));

    if (!loginRes.ok) {
      return NextResponse.json(
        {
          detail:
            loginData?.detail || "No se pudo iniciar sesión. Verifica tus credenciales.",
        },
        { status: loginRes.status }
      );
    }

    const accessToken: string | undefined = loginData?.access_token;
    if (!accessToken) {
      return NextResponse.json(
        { detail: "Respuesta de autenticación inválida desde el servidor." },
        { status: 502 }
      );
    }

    const meRes = await fetch(`${backendUrl}/api/v1/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    const userData = await meRes.json().catch(() => null);
    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, accessToken, getAuthCookieOptions());

    return NextResponse.json({ user: userData }, { status: 200 });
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
