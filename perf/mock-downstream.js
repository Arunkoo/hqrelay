// Fake customer endpoint for load experiments. Counts deliveries per body.round.
const http = require("node:http");

const PORT = Number(process.env.MOCK_PORT) || 4000;
let counts = {};

function send(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

http
  .createServer((req, res) => {
    if (req.method === "GET" && req.url === "/counts") return send(res, 200, counts);

    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      if (req.method !== "POST") return send(res, 404, { error: "not found" });
      if (req.url === "/reset") {
        counts = {};
        return send(res, 200, { ok: true, reset: true });
      }
      let key = "invalid";
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString());
        if (body && body.round !== undefined && body.round !== null) key = String(body.round);
      } catch {}
      counts[key] = (counts[key] || 0) + 1;
      console.log(`${new Date().toISOString()} round=${key}`);
      send(res, 200, { ok: true });
    });
  })
  .listen(PORT, () => console.log(`mock-downstream listening on :${PORT}`));
