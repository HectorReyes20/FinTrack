export const AUTH_COOKIE_NAME = "fintrack_access_token";

export function getBackendBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
  return raw.replace(/\/+$/, "");
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 30, // 30 minutos (alineado con ACCESS_TOKEN_EXPIRE_MINUTES=30 en FastAPI)
  };
}
