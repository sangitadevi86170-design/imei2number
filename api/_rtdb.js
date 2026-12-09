const fs = require("fs");
const path = require("path");

/**
 * Lightweight zero-dependency .env loader for local Node runs.
 * On cloud hosts (Render/Vercel), environment variables are injected into process.env.
 */
function loadLocalEnv() {
  try {
    const envPath = path.resolve(__dirname, "..", ".env");
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (e) {
    // Ignore local env read issues in restricted sandboxes
  }
}

loadLocalEnv();

function getConfig() {
  return {
    RTDB_BASE_URL: (process.env.RTDB_BASE_URL || "").replace(/\/+$/, ""),
    RTDB_OWNER: process.env.RTDB_OWNER || "TOXIC",
    RTDB_SIGNATURE: process.env.RTDB_SIGNATURE || "Development by TOXIC",
    DEFAULT_WEBSITE_NAME: process.env.WEBSITE_NAME || "IMEI TrackPro",
    DEFAULT_DEVELOPER_NAME: process.env.DEVELOPER_NAME || "TOXIC",
    CREDIT_HANDLE: process.env.CREDIT_HANDLE || "@TOXIC_ADMINN",
    DEVELOPER_HANDLE: process.env.DEVELOPER_HANDLE || "@BotXHere",
    OWNER_HANDLE: process.env.OWNER_HANDLE || "@botadminshere",
    DM_HANDLE: process.env.DM_HANDLE || "@FindToMyName",
    ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN || "*",
    DEFAULT_ACTIVATION_DATE: process.env.DEFAULT_ACTIVATION_DATE || "12-03-2025",
    POLL_INTERVAL_MS: Math.max(250, Number(process.env.POLL_INTERVAL_MS) || 750),
    MAX_WAIT_MS: Math.min(90000, Math.max(1000, Number(process.env.MAX_WAIT_MS) || 90000)),
    ENABLE_SIMULATOR: process.env.ENABLE_SIMULATOR === "true",
    API_KEY: process.env.API_KEY || ""
  };
}

function getCredits() {
  const cfg = getConfig();
  return {
    credit: cfg.CREDIT_HANDLE,
    developer: cfg.DEVELOPER_HANDLE,
    owner: cfg.OWNER_HANDLE
  };
}

function getMeta(rawData) {
  const cfg = getConfig();
  return {
    rtdbSignature: (rawData && rawData.rtdbSignature) || cfg.RTDB_SIGNATURE,
    developedBy: (rawData && rawData.developedBy) || cfg.DEFAULT_DEVELOPER_NAME
  };
}

function sendJson(res, statusCode, payload) {
  return res.status(statusCode).json({
    ...payload,
    credits: getCredits()
  });
}

function setCorsHeaders(res) {
  const cfg = getConfig();
  res.setHeader("Access-Control-Allow-Origin", cfg.ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-api-key");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("X-Developed-By", cfg.DM_HANDLE);
}

function requireRtdbUrl(res) {
  const { RTDB_BASE_URL } = getConfig();
  if (!RTDB_BASE_URL) {
    sendJson(res, 500, {
      success: false,
      status: "ERROR",
      error:
        "Server configuration missing: set RTDB_BASE_URL in .env or Environment Variables."
    });
    return null;
  }
  return RTDB_BASE_URL;
}

function checkApiKey(req, res) {
  const { API_KEY, DM_HANDLE } = getConfig();
  if (!API_KEY) return true;

  const providedKey =
    req.headers["x-api-key"] ||
    (req.query && (req.query.apikey || req.query.api_key || req.query.key));

  if (providedKey !== API_KEY) {
    sendJson(res, 401, {
      success: false,
      status: "UNAUTHORIZED",
      error: "Unauthorized. Valid API key required.",
      contact: `DM ${DM_HANDLE} for API access`
    });
    return false;
  }
  return true;
}

async function ensureRtdbIdentity(websiteName, developerName) {
  const cfg = getConfig();
  if (!cfg.RTDB_BASE_URL) {
    throw new Error("RTDB_BASE_URL is not configured");
  }

  const payload = {
    rtdbOwner: cfg.RTDB_OWNER,
    rtdbSignature: cfg.RTDB_SIGNATURE,
    websiteName: websiteName || cfg.DEFAULT_WEBSITE_NAME,
    websiteDeveloper: developerName || cfg.DEFAULT_DEVELOPER_NAME,
    mode: "No-Login Direct API"
  };

  const response = await fetch(`${cfg.RTDB_BASE_URL}/rtdb_identity.json`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  return response.ok;
}

function cleanObject(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined && v !== "") {
      out[k] = v;
    }
  }
  return out;
}

function formatDeviceName(brand, model) {
  const b = (brand || "").toString().trim();
  const m = (model || "").toString().trim();
  if (b && m) {
    return m.toLowerCase().startsWith(b.toLowerCase()) ? m : `${b} ${m}`;
  }
  return b || m || null;
}

function normalizeReply(rawData, fallbackRequestId, fallbackImei, startedAt) {
  if (!rawData || typeof rawData !== "object") return null;

  const status = (rawData.status || "PENDING").toString().toUpperCase();
  const requestId = rawData.requestId || fallbackRequestId || null;
  const imei = rawData.imei || fallbackImei || null;

  const brand = rawData.brand || rawData.make || rawData.deviceBrand || null;
  const model = rawData.model || rawData.deviceModel || rawData.device_model || null;

  const data = cleanObject({
    activeNumber:
      rawData.activeNumber ||
      rawData.active_number ||
      rawData.phoneNumber ||
      rawData.phone ||
      rawData.mobile ||
      null,
    carrier:
      rawData.carrier ||
      rawData.networkCarrier ||
      rawData.network_carrier ||
      rawData.telecom ||
      null,
    circle:
      rawData.circle ||
      rawData.telecomCircle ||
      rawData.location ||
      rawData.state ||
      null,
    networkType:
      rawData.networkType ||
      rawData.network_type ||
      rawData.generation ||
      null,
    device: formatDeviceName(brand, model),
    brand,
    model,
    imsiMasked: rawData.imsi || rawData.imsiMasked || null,
    activationDate:
      rawData.activationDate ||
      rawData.activation_date ||
      rawData.date ||
      null
  });

  const tsNum = Number(rawData.timestamp);
  const timestamp = Number.isFinite(tsNum) && tsNum > 0
    ? new Date(tsNum).toISOString()
    : new Date().toISOString();

  const responseTime =
    startedAt && Number.isFinite(startedAt)
      ? `${((Date.now() - startedAt) / 1000).toFixed(2)}s`
      : undefined;

  const defaultMessage =
    status === "SUCCESS"
      ? "IMEI lookup completed successfully"
      : status === "FAILED"
      ? "IMEI lookup failed"
      : "Request is being processed";

  const response = {
    success: status === "SUCCESS",
    status,
    requestId,
    imei,
    ...(responseTime ? { responseTime } : {}),
    timestamp,
    ...(status === "SUCCESS" ? { data } : {}),
    message: rawData.message || rawData.error || rawData.note || defaultMessage,
    meta: getMeta(rawData),
    credits: getCredits()
  };

  return response;
}

module.exports = {
  loadLocalEnv,
  getConfig,
  getCredits,
  getMeta,
  sendJson,
  setCorsHeaders,
  requireRtdbUrl,
  checkApiKey,
  ensureRtdbIdentity,
  normalizeReply
};
