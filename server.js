const http = require("http");
const { loadLocalEnv, getConfig, sendJson } = require("./api/_rtdb");

loadLocalEnv();

const trackHandler = require("./api/track");
const statusHandler = require("./api/status");

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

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
    res.end(JSON.stringify(obj, null, 2));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  attachHelpers(res);

  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;

    const query = {};
    for (const [k, v] of reqUrl.searchParams.entries()) {
      query[k] = v;
    }
    req.query = query;

    if (pathname === "/") {
      const cfg = getConfig();
      return sendJson(res, 200, {
        ok: true,
        service: cfg.DEFAULT_WEBSITE_NAME,
        message: `Private IMEI API - DM ${cfg.DM_HANDLE} for access`,
        endpoints: {
          track: "/api/track?imei=15_DIGIT_IMEI&apikey=YOUR_KEY",
          status: "/api/status?requestId=req_...&apikey=YOUR_KEY",
          health: "/healthz"
        }
      });
    }

    if (pathname === "/health" || pathname === "/healthz") {
      return sendJson(res, 200, {
        ok: true,
        service: "imei-trackpro",
        uptimeSeconds: Math.floor(process.uptime())
      });
    }

    if (pathname === "/api/track") {
      req.body = await parseJsonBody(req);
      return await trackHandler(req, res);
    }

    if (pathname === "/api/status") {
      req.body = await parseJsonBody(req);
      return await statusHandler(req, res);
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
    console.log(`IMEI TrackPro API running on http://${HOST}:${PORT}`);
  });
}

module.exports = server;
