const allowedRoots = new Set(["auth", "cards", "fixed-costs", "transations"]);
const requestHeaders = ["accept", "content-type", "origin", "referer", "sec-fetch-site"];
const responseHeaders = ["allow", "content-type", "location", "retry-after"];
const balanceCookies = new Set([
  "balance_auth",
  "balance_google_oauth_state",
  "balance_google_link",
]);

const privateHeaders = {
  "Cache-Control": "no-store",
  "Netlify-CDN-Cache-Control": "no-store",
};

function error(status, message) {
  return Response.json({ message }, { status, headers: privateHeaders });
}

export const config = { path: ["/api", "/api/*"] };

export default async function proxy(request, context) {
  const incoming = new URL(request.url);
  const path = incoming.pathname.slice("/api".length) || "/";
  const root = path.split("/")[1];
  const isProfileUpdate = request.method === "PUT" &&
    /^\/user\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(path);
  if (path === "/" ? request.method !== "GET" : !allowedRoots.has(root) && !isProfileUpdate) {
    return error(404, "Rota não encontrada.");
  }

  const origin = process.env.BALANCE_API_ORIGIN;
  const secret = process.env.BALANCE_WEB_PROXY_SECRET;
  if (!origin || !secret || !context.ip) {
    return error(503, "API indisponível.");
  }

  try {
    const upstreamUrl = new URL(origin);
    if (
      upstreamUrl.protocol !== "https:" ||
      upstreamUrl.origin !== origin.replace(/\/$/, "")
    ) {
      return error(503, "API indisponível.");
    }
    upstreamUrl.pathname = path;
    upstreamUrl.search = incoming.search;

    const headers = new Headers({
      "X-Balance-Proxy-Secret": secret,
      "X-Balance-Client-IP": context.ip,
    });
    for (const name of requestHeaders) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    const cookies = (request.headers.get("cookie") ?? "")
      .split(";")
      .map((cookie) => cookie.trim())
      .filter((cookie) => balanceCookies.has(cookie.split("=", 1)[0]));
    if (cookies.length) headers.set("cookie", cookies.join("; "));

    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: request.body ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(50_000),
    });

    const outgoing = new Headers(privateHeaders);
    for (const name of responseHeaders) {
      const value = upstream.headers.get(name);
      if (value !== null) outgoing.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) {
      outgoing.append("Set-Cookie", cookie);
    }
    return new Response(upstream.body, { status: upstream.status, headers: outgoing });
  } catch {
    return error(502, "Não foi possível acessar a API.");
  }
}
