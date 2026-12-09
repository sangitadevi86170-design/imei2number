const {
  getConfig,
  getMeta,
  sendJson,
  setCorsHeaders,
  requireRtdbUrl,
  checkApiKey,
  ensureRtdbIdentity,
  normalizeReply
} = require("./_rtdb");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const rawImei = (req.query.imei || body.imei || "").toString().trim();
  const cleanImei = rawImei.replace(/\D/g, "");

  if (!/^\d{15}$/.test(cleanImei)) {
    return sendJson(res, 400, {
      success: false,
      status: "INVALID_INPUT",
      error: "Invalid IMEI. Exactly 15 numeric digits are required.",
      example: "/api/track?imei=354123098765432"
    });
  }

  const activationDate =
    (
      req.query.activationDate ||
      body.activationDate ||
      cfg.DEFAULT_ACTIVATION_DATE
    )
      .toString()
      .trim() || cfg.DEFAULT_ACTIVATION_DATE;

  const websiteName =
    (req.query.websiteName || body.websiteName || cfg.DEFAULT_WEBSITE_NAME)
      .toString()
      .trim() || cfg.DEFAULT_WEBSITE_NAME;

  const developerName =
    (req.query.developedBy || body.developedBy || cfg.DEFAULT_DEVELOPER_NAME)
      .toString()
      .trim() || cfg.DEFAULT_DEVELOPER_NAME;

  // Wait by default so opening /api/track?imei=...&apikey=... returns the full SUCCESS JSON directly.
  // Pass wait=false / wait=0 to return requestId immediately.
  const waitParam = req.query.wait !== undefined ? req.query.wait : body.wait;
  const shouldWait =
    waitParam === undefined ||
    (waitParam !== false &&
      waitParam !== "false" &&
      waitParam !== "0" &&
      waitParam !== 0);

  const startedAt = Date.now();
  const requestId = "req_" + startedAt;

  const outgoingPayload = {
    requestId,
    imei: cleanImei,
    status: "PENDING",
    timestamp: startedAt,
    activationDate,
    rtdbSignature: cfg.RTDB_SIGNATURE,
    developedBy: developerName
  };

  try {
    await Promise.allSettled([ensureRtdbIdentity(websiteName, developerName)]);

    const targetUrl = `${rtdbBaseUrl}/tracking_requests/${requestId}.json`;
    const putResponse = await fetch(targetUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(outgoingPayload)
    });

    if (!putResponse.ok) {
      return sendJson(res, 502, {
        success: false,
        status: "UPSTREAM_ERROR",
        error: `RTDB dispatch failed with HTTP ${putResponse.status}`
      });
    }

    if (shouldWait) {
      const deadline = Date.now() + cfg.MAX_WAIT_MS;
      while (Date.now() < deadline) {
        await sleep(cfg.POLL_INTERVAL_MS);
        const pollRes = await fetch(targetUrl, { cache: "no-store" });
        if (pollRes.ok) {
          const pollData = await pollRes.json();
          const normalized = normalizeReply(
            pollData,
            requestId,
            cleanImei,
            startedAt
          );
          if (
            normalized &&
            (normalized.status === "SUCCESS" || normalized.status === "FAILED")
          ) {
            return res.status(200).json(normalized);
          }
        }
      }
    }

    return sendJson(res, 202, {
      success: true,
      status: "PENDING",
      requestId,
      imei: cleanImei,
      responseTime: `${((Date.now() - startedAt) / 1000).toFixed(2)}s`,
      timestamp: new Date(startedAt).toISOString(),
      statusUrl: `/api/status?requestId=${encodeURIComponent(requestId)}`,
      message: shouldWait
        ? "Responder timed out. Poll statusUrl to check for late reply."
        : "Tracking request dispatched. Poll statusUrl every 1s for up to 90s.",
      meta: getMeta({ rtdbSignature: cfg.RTDB_SIGNATURE, developedBy: developerName })
    });
  } catch (err) {
    return sendJson(res, 500, {
      success: false,
      status: "ERROR",
      error: err.message || "Internal server error"
    });
  }
};
