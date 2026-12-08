const http = require("http");
const fs = require("fs");
const path = require("path");
const { loadLocalEnv, sendJson } = require("./api/_rtdb");

loadLocalEnv();

const trackHandler = require("./api/track");
const statusHandler = require("./api/status");

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const INDEX_PATH = path.join(__dirname, "index.html");

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      return resolve({});
    }
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > 1024 * 64) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

function attachHelpers(res) {
  res.statusCode = 200;
  res.status = function (code) {
    res.statusCode = code;
    return res;
  };
  res.json = function (obj) {
    if (!res.headersSent) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  attachHelpers(res);

  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;

    // Build Express-like req.query
    const query = {};
    for (const [k, v] of reqUrl.searchParams.entries()) {
      query[k] = v;
    }
    req.query = query;

    // Health check for Render
    if (pathname === "/health" || pathname === "/healthz") {
      return sendJson(res, 200, {
        ok: true,
        service: "imei-trackpro",
        uptimeSeconds: Math.floor(process.uptime())
      });
    }

    // API Routes
    if (pathname === "/api/track") {
      req.body = await parseJsonBody(req);
      return await trackHandler(req, res);
    }

    if (pathname === "/api/status") {
      req.body = await parseJsonBody(req);
      return await statusHandler(req, res);
    }

    // Serve Protected Frontend
    if (pathname === "/" || pathname === "/index.html") {
      const html = fs.readFileSync(INDEX_PATH, "utf8");
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "X-Source-Code-Notice": "Protected - DM @FindToMyName for source code"
      });
      return res.end(html);
    }

    return sendJson(res, 404, {
      success: false,
      error: "Route not found"
    });
  } catch (err) {
    return sendJson(res, 500, {
      success: false,
      error: err.message || "Internal server error"
    });
  }
});

// Allow full 90s+ tracking requests on Render without premature timeout
server.requestTimeout = 120000;
server.headersTimeout = 65000;

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`IMEI TrackPro Server running on http://${HOST}:${PORT}`);
  });
}

module.exports = server;
