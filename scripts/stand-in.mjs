// A stand-in for the core API, which doesn't exist yet. It keeps sales in memory
// and accepts each sale ID once. Nothing here touches stock.

export function createStandIn() {
  const sales = new Map();
  const api = {
    sales,
    /** Set to lose the next reply after the sale has been accepted. */
    dropNextReply: false,
    /** Answers /api/sales; returns false for anything else. */
    handle(req, res) {
      if (req.url.split("?")[0] !== "/api/sales") return false;
      const reply = (status, body) => {
        res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
        res.end(JSON.stringify(body));
      };
      if (req.method === "GET") return reply(200, [...sales.values()]), true;
      if (req.method !== "POST") return reply(405, { error: "Not allowed" }), true;
      let text = "";
      req.on("data", (chunk) => (text += chunk));
      req.on("end", () => {
        let sale;
        try {
          sale = JSON.parse(text);
        } catch {
          return reply(400, { error: "Not JSON" });
        }
        if (!sale?.id || !sale.receiptNo || !sale.soldAt || !(sale.qty > 0)) return reply(400, { error: "Sale is incomplete" });
        const known = sales.get(sale.id);
        if (!known) sales.set(sale.id, { ...sale, receivedAt: Date.now() });
        if (api.dropNextReply) {
          api.dropNextReply = false;
          return req.socket.destroy();
        }
        reply(known ? 200 : 201, { receivedAt: sales.get(sale.id).receivedAt, duplicate: !!known });
      });
      return true;
    },
  };
  return api;
}

/** Serves the stand-in from Vite's dev and preview servers. */
export function standInPlugin() {
  const api = createStandIn();
  const use = (server) => {
    server.middlewares.use((req, res, next) => api.handle(req, res) || next());
  };
  return { name: "stand-in-api", configureServer: use, configurePreviewServer: use };
}
