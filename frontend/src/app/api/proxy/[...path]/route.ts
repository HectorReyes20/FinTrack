import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, getBackendBaseUrl } from "@/lib/server-api";

async function forwardToFastAPI(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  const backendUrl = getBackendBaseUrl();
  const subPath = path.join("/");
  const search = request.nextUrl.search || "";
  const targetUrl = `${backendUrl}/api/v1/${subPath}${search}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers["Content-Type"] = contentType;
  }

  let bodyText: string | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    const raw = await request.text();
    if (raw) {
      bodyText = raw;
    }
  }

  try {
    const response = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: bodyText,
      cache: "no-store",
    });

    if (response.status === 401) {
      cookieStore.delete(AUTH_COOKIE_NAME);
    }

    if (response.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        detail:
          "El servidor backend (FastAPI) no está disponible en este momento.",
      },
      { status: 503 }
    );
  }
}

export const GET = forwardToFastAPI;
export const POST = forwardToFastAPI;
export const PUT = forwardToFastAPI;
export const DELETE = forwardToFastAPI;
