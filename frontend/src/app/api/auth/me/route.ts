import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getBackendBaseUrl } from "@/lib/server-api";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return NextResponse.json(
      { detail: "No existe una sesión activa" },
      { status: 401 }
    );
  }

  try {
    const backendUrl = getBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/v1/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (res.status === 401 || res.status === 403) {
      cookieStore.delete(AUTH_COOKIE_NAME);
      return NextResponse.json(
        { detail: "La sesión ha expirado. Inicia sesión nuevamente." },
        { status: 401 }
      );
    }

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      {
        detail:
          "No se pudo verificar la sesión con FinTrack API. Comprueba que el backend esté activo.",
      },
      { status: 503 }
    );
  }
}
