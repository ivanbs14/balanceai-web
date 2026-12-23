import assert from "node:assert/strict";
import { test } from "node:test";
import proxy from "../netlify/functions/balance-api.mjs";

test("preserves the OAuth redirect and forwards the first-party session", async (t) => {
  const origin = "https://api.example.test";
  const secret = "a-test-only-proxy-key-with-32-chars";
  const settings = {
    BALANCE_API_ORIGIN: origin,
    BALANCE_WEB_PROXY_SECRET: secret,
  };
  for (const [name, value] of Object.entries(settings)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }

  const location = "https://web.example.test";
  const cookies = [
    "balance_auth=session; HttpOnly; Path=/; Secure",
    "balance_google_oauth_state=; Max-Age=0; Path=/",
  ];
  const fetchUpstream = t.mock.method(globalThis, "fetch", async (url) => {
    if (url.pathname === "/auth/me") {
      return Response.json({ user: { id: "user-1" } });
    }
    const headers = new Headers({ Location: location });
    for (const cookie of cookies) headers.append("Set-Cookie", cookie);
    return new Response(null, { status: 302, headers });
  });

  const callback = await proxy(
    new Request(`${location}/api/auth/google/callback?code=fake&state=nonce`, {
      headers: {
        Cookie: "balance_google_oauth_state=nonce; unrelated=private",
        "X-Balance-Client-IP": "198.51.100.3",
        "X-Balance-Proxy-Secret": "untrusted",
      },
    }),
    { ip: "192.0.2.41" },
  );

  assert.equal(callback.status, 302);
  assert.equal(callback.headers.get("Location"), location);
  assert.equal(callback.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(callback.headers.getSetCookie(), cookies);
  const [target, options] = fetchUpstream.mock.calls[0].arguments;
  assert.equal(target.href, `${origin}/auth/google/callback?code=fake&state=nonce`);
  assert.equal(options.redirect, "manual");
  assert.equal(options.headers.get("Cookie"), "balance_google_oauth_state=nonce");
  assert.equal(options.headers.get("X-Balance-Client-IP"), "192.0.2.41");
  assert.equal(options.headers.get("X-Balance-Proxy-Secret"), secret);

  const session = await proxy(
    new Request(`${location}/api/auth/me`, {
      headers: { Cookie: "balance_auth=session" },
    }),
    { ip: "192.0.2.41" },
  );
  assert.equal(session.status, 200);
  assert.deepEqual(await session.json(), { user: { id: "user-1" } });
  assert.equal(
    fetchUpstream.mock.calls[1].arguments[1].headers.get("Cookie"),
    "balance_auth=session",
  );
});

test("only exposes routes used by the main web app", async (t) => {
  const fetchUpstream = t.mock.method(globalThis, "fetch");
  const response = await proxy(
    new Request("https://web.example.test/api/internal/metrics"),
    { ip: "192.0.2.41" },
  );
  assert.equal(response.status, 404);
  assert.equal(fetchUpstream.mock.callCount(), 0);
});

test("forwards authenticated profile updates and keeps other user routes private", async (t) => {
  const settings = {
    BALANCE_API_ORIGIN: "https://api.example.test",
    BALANCE_WEB_PROXY_SECRET: "a-test-only-proxy-key-with-32-chars",
  };
  for (const [name, value] of Object.entries(settings)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }

  const path = "/user/7de11eb6-57e2-4c85-8edb-88e493059a24";
  const web = "https://web.example.test/api";
  const context = { ip: "192.0.2.41" };
  const body = JSON.stringify({ currentPassword: "current-test", password: "new-test" });
  const fetchUpstream = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ name: "Nome do perfil" }),
  );

  const response = await proxy(new Request(`${web}${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: "balance_auth=session" },
    body,
  }), context);

  assert.equal(response.status, 200);
  const [target, options] = fetchUpstream.mock.calls[0].arguments;
  assert.equal(target.href, `${settings.BALANCE_API_ORIGIN}${path}`);
  assert.equal(options.method, "PUT");
  assert.equal(options.headers.get("Cookie"), "balance_auth=session");
  assert.equal(options.headers.get("Content-Type"), "application/json");
  assert.equal(new TextDecoder().decode(options.body), body);
  assert.equal((await proxy(new Request(`${web}${path}`), context)).status, 404);
  assert.equal((await proxy(new Request(`${web}/user`, { method: "POST" }), context)).status, 404);
  assert.equal(fetchUpstream.mock.callCount(), 1);
});
