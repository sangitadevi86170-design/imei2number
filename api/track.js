const {
  getConfig,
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
    return res.status(405).json({
      success: false,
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
    return res.status(400).json({
      success: false,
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

  const shouldWait =
    req.query.wait === "1" ||
    req.query.wait === "true" ||
    body.wait === true ||
    body.wait === "true";

  const requestId = "req_" + Date.now();

  const outgoingPayload = {
    requestId,
    imei: cleanImei,
    status: "PENDING",
    timestamp: Date.now(),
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
      return res.status(502).json({
        success: false,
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
          const normalized = normalizeReply(pollData, requestId, cleanImei);
          if (
            normalized &&
            (normalized.status === "SUCCESS" || normalized.status === "FAILED")
          ) {
            return res.status(200).json(normalized);
          }
        }
      }
    }

    return res.status(202).json({
      success: true,
      requestId,
      imei: cleanImei,
      status: "PENDING",
      statusUrl: `/api/status?requestId=${encodeURIComponent(requestId)}`,
      message:
        "Tracking request dispatched. Poll statusUrl every 1s for up to 90s.",
      developedBy: developerName,
      rtdbSignature: cfg.RTDB_SIGNATURE
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err.message || "Internal server error"
    });
  }
};
