const {
  getConfig,
  sendJson,
  setCorsHeaders,
  requireRtdbUrl,
  checkApiKey,
  ensureRtdbIdentity,
  normalizeReply
} = require("./_rtdb");

module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return sendJson(res, 405, {
      success: false,
      status: "METHOD_NOT_ALLOWED",
      error: "Method not allowed. Use GET or POST."
    });
  }

  if (!checkApiKey(req, res)) return;

  const rtdbBaseUrl = requireRtdbUrl(res);
  if (!rtdbBaseUrl) return;

  const cfg = getConfig();

  // Health / RTDB Identity ping endpoint: GET /api/status?ping=1
  if (req.query.ping === "1" || req.query.ping === "true") {
    try {
      const websiteName = (req.query.websiteName || cfg.DEFAULT_WEBSITE_NAME)
        .toString()
        .trim();
      const developerName = (
        req.query.developerName || cfg.DEFAULT_DEVELOPER_NAME
      )
        .toString()
        .trim();
      const ok = await ensureRtdbIdentity(websiteName, developerName);
      return sendJson(res, ok ? 200 : 502, {
        success: ok,
        connected: ok,
        rtdbOwner: cfg.RTDB_OWNER,
        rtdbSignature: cfg.RTDB_SIGNATURE
      });
    } catch (err) {
      return sendJson(res, 502, {
        success: false,
        connected: false,
        error: err.message
      });
    }
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const requestId = (
    req.query.requestId ||
    req.query.id ||
    body.requestId ||
    ""
  )
    .toString()
    .trim();

  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(requestId)) {
    return sendJson(res, 400, {
      success: false,
      status: "INVALID_INPUT",
      error: "Invalid or missing requestId.",
      example: "/api/status?requestId=req_1733689720000"
    });
  }

  // Optional test simulator endpoint (ONLY enabled if ENABLE_SIMULATOR=true in .env)
  if (
    (req.query.simulate === "1" || body.simulate === true) &&
    cfg.ENABLE_SIMULATOR
  ) {
    try {
      const targetUrl = `${rtdbBaseUrl}/tracking_requests/${encodeURIComponent(
        requestId
      )}.json`;
      const mockReply = {
        requestId,
        imei: (body.imei || "354123098765432").toString(),
        status: "SUCCESS",
        timestamp: Date.now(),
        activeNumber:
          "+91 98" + Math.floor(10000000 + Math.random() * 90000000),
        carrier: "Jio 5G TrueVoLTE",
        circle: "Delhi NCR & Northern Telecom",
        brand: "Samsung Mobile",
        model: "Galaxy S24 Ultra 5G",
        networkType: "5G Standalone (VoNR)",
        imsiMasked: "404-45-********91",
        activationDate: cfg.DEFAULT_ACTIVATION_DATE,
        rtdbSignature: cfg.RTDB_SIGNATURE,
        developedBy: cfg.DEFAULT_DEVELOPER_NAME
      };

      const patchRes = await fetch(targetUrl, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mockReply)
      });

      return sendJson(res, patchRes.ok ? 200 : 502, {
        success: patchRes.ok,
        simulated: true
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }

  try {
    const targetUrl = `${rtdbBaseUrl}/tracking_requests/${encodeURIComponent(
      requestId
    )}.json`;

    const rtdbRes = await fetch(targetUrl, { cache: "no-store" });
    if (!rtdbRes.ok) {
      return sendJson(res, 502, {
        success: false,
        error: `RTDB fetch failed with HTTP ${rtdbRes.status}`
      });
    }

    const rawData = await rtdbRes.json();
    if (!rawData) {
      return sendJson(res, 404, {
        success: false,
        status: "NOT_FOUND",
        requestId,
        error: "Tracking request not found."
      });
    }

    const normalized = normalizeReply(rawData, requestId, rawData.imei);
    return res.status(200).json(normalized);
  } catch (err) {
    return sendJson(res, 500, {
      success: false,
      error: err.message || "Internal server error"
    });
  }
};
