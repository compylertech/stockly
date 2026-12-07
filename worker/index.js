// One Worker serves the whole suite: the built shell and apps from ./dist, and /api/bff, which it hands on to the BFF.
// The BFF is a Node server and runs somewhere else; set BFF_ORIGIN (Workers → stockly → Settings → Variables) to its address, e.g. https://stockly-bff.example.com
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/bff/") && url.pathname !== "/api/bff") return env.ASSETS.fetch(request);
    if (!env.BFF_ORIGIN) return Response.json({ code: "SERVER_UNAVAILABLE", message: "The server couldn't be reached. Try again shortly." }, { status: 502 });
    const target = new URL(url.pathname + url.search, env.BFF_ORIGIN);
    const headers = new Headers(request.headers);
    // The BFF checks that a change comes from its own page, and rate-limits by caller: tell it who and where.
    headers.set("x-forwarded-host", url.host);
    headers.set("x-forwarded-proto", "https");
    const caller = request.headers.get("cf-connecting-ip");
    if (caller) headers.set("x-forwarded-for", caller);
    try {
      return await fetch(new Request(target, { method: request.method, headers, body: request.body, redirect: "manual" }));
    } catch {
      return Response.json({ code: "SERVER_UNAVAILABLE", message: "The server couldn't be reached. Try again shortly." }, { status: 502 });
    }
  },
};
