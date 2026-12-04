/**
 * Cliente HTTP centralizado para comunicarse con los Route Handlers (BFF) y FastAPI.
 * Ningún componente de interfaz realiza llamadas fetch directas.
 */

export class ApiError extends Error {
  public readonly status: number;
  public readonly rawDetail: unknown;

  constructor(message: string, status: number, rawDetail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.rawDetail = rawDetail;
  }
}

function formatFastApiDetail(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === "object" && "msg" in first) {
      const field =
        "loc" in first && Array.isArray(first.loc)
          ? String(first.loc[first.loc.length - 1])
          : "";
      return field ? `${field}: ${String(first.msg)}` : String(first.msg);
    }
  }
  return fallback;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    typeof options.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  const response = await fetch(endpoint, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !endpoint.startsWith("/api/auth/")
    ) {
      window.dispatchEvent(new CustomEvent("fintrack:unauthorized"));
    }

    const message = formatFastApiDetail(
      data?.detail,
      `Error HTTP ${response.status} al procesar la solicitud`
    );
    throw new ApiError(message, response.status, data?.detail);
  }

  return data as T;
}
