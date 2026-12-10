const DEFAULT_BACKEND_API_URL = "http://localhost:8000/api";

export const DEFAULT_ORG_IDENTIFIER =
  process.env.CRM_ORG_IDENTIFIER ||
  process.env.NEXT_PUBLIC_CRM_ORG_IDENTIFIER ||
  "venika";

function backendBaseUrl() {
  return (
    process.env.CRM_BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_CRM_BACKEND_API_URL ||
    DEFAULT_BACKEND_API_URL
  ).replace(/\/+$/, "");
}

export function backendUrl(path: string, searchParams?: URLSearchParams) {
  const url = new URL(`${backendBaseUrl()}${path}`);

  searchParams?.forEach((value, key) => {
    url.searchParams.append(key, value);
  });

  return url;
}

function passthroughHeaders(request: Request, includeAuthorization: boolean) {
  const headers = new Headers();
  const authorization = request.headers.get("authorization");
  const contentType = request.headers.get("content-type");

  if (includeAuthorization && authorization) {
    headers.set("authorization", authorization);
  }

  if (contentType) {
    headers.set("content-type", contentType);
  }

  return headers;
}

async function responseBody(response: Response) {
  if (response.status === 204) {
    return null;
  }

  return await response.text();
}

export async function proxyCalendarRequest(
  request: Request,
  path: string,
  options: { includeAuthorization?: boolean } = {}
) {
  const sourceUrl = new URL(request.url);
  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await request.text() : undefined;

  const backendResponse = await fetch(backendUrl(path, sourceUrl.searchParams), {
    method,
    headers: passthroughHeaders(request, options.includeAuthorization ?? true),
    body,
    cache: "no-store",
  });

  const bodyText = await responseBody(backendResponse);
  const headers = new Headers();
  const contentType = backendResponse.headers.get("content-type");

  if (contentType) {
    headers.set("content-type", contentType);
  }

  return new Response(bodyText, {
    status: backendResponse.status,
    headers,
  });
}

export async function proxyJsonError(error: unknown, fallback: string) {
  return Response.json(
    {
      status: "error",
      message: error instanceof Error ? error.message : fallback,
    },
    { status: 502 }
  );
}
