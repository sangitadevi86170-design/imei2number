const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { loadLocalEnv, getConfig } = require("./api/_rtdb");

loadLocalEnv();
const cfg = getConfig();
const dmHandle = process.env.DM_HANDLE || "@FindToMyName";
const dmUrl = process.env.DM_URL || "https://t.me/FindToMyName";

const srcPath = path.join(__dirname, "src", "index.html");
const outPath = path.join(__dirname, "index.html");

let rawHtml = fs.readFileSync(srcPath, "utf8");

// Inject .env defaults into frontend template
rawHtml = rawHtml
  .replace(/__ENV_WEBSITE_NAME__/g, cfg.DEFAULT_WEBSITE_NAME)
  .replace(/__ENV_DEVELOPER_NAME__/g, cfg.DEFAULT_DEVELOPER_NAME)
  .replace(/__ENV_DM_HANDLE__/g, dmHandle);

// Extract <style>...</style>
const styleMatch = rawHtml.match(/<style>([\s\S]*?)<\/style>/i);
if (!styleMatch) throw new Error("Could not find <style> block in src/index.html");
const css = styleMatch[1];

// Extract <script>...</script> (last script block in body)
const scriptMatch = rawHtml.match(/<script>([\s\S]*?)<\/script>/i);
if (!scriptMatch) throw new Error("Could not find <script> block in src/index.html");
const js = scriptMatch[1];

// Extract <body>...</body> without the <script>...</script>
const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
if (!bodyMatch) throw new Error("Could not find <body> block in src/index.html");
const html = bodyMatch[1].replace(/<script>[\s\S]*?<\/script>/i, "").trim();

// Verify extracted JS is valid before bundling
new Function(js);

const bundleJson = JSON.stringify({ css, html, js });
const bundleBytes = Buffer.from(bundleJson, "utf8");

// Generate random 32-byte XOR key
const keyBytes = crypto.randomBytes(32);
const encrypted = Buffer.alloc(bundleBytes.length);
for (let i = 0; i < bundleBytes.length; i++) {
  encrypted[i] = bundleBytes[i] ^ keyBytes[i % keyBytes.length];
}

const payloadB64 = encrypted.toString("base64");
const keyB64 = keyBytes.toString("base64");

const protectedHtml = `<!--
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   Hey friend! Looking at the View Source?                                    ║
║                                                                              ║
║   Please, if you want the source code or full API setup,                     ║
║   DM me personally — I'd be happy to chat with you directly!                 ║
║                                                                              ║
║   Personal DM : ${dmHandle.padEnd(59, " ")}║
║   Telegram    : ${dmUrl.padEnd(59, " ")}║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
-->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title id="page-title">${cfg.DEFAULT_WEBSITE_NAME} - Live IMEI-to-Mobile Tracking</title>
  <meta name="description" content="Direct No-Login IMEI to Mobile Number Tracker">
  <meta name="theme-color" content="#0a0f1d">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220%22 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📡</text></svg>">
</head>
<body data-theme="dark">
  <noscript>
    <div style="font-family:sans-serif;padding:40px;text-align:center;color:#fff;background:#0a0f1d;min-height:100vh;">
      <h2>Source Code Protected</h2>
      <p>Please enable JavaScript to use this portal, or DM <strong>${dmHandle}</strong> personally for source access.</p>
    </div>
  </noscript>
  <script>
  (function(){
    var _0x9a="${keyB64}";
    var _0x4f="${payloadB64}";
    function _d(b){var s=atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
    var k=_d(_0x9a),p=_d(_0x4f),o=new Uint8Array(p.length);
    for(var i=0;i<p.length;i++)o[i]=p[i]^k[i%k.length];
    var pkg=JSON.parse(new TextDecoder("utf-8").decode(o));
    var st=document.createElement("style");st.textContent=pkg.css;document.head.appendChild(st);
    document.body.innerHTML=pkg.html;
    (new Function(pkg.js))();
  })();
  </script>
</body>
</html>
`;

fs.writeFileSync(outPath, protectedHtml, "utf8");
console.log("Generated protected index.html:", outPath, "Size:", protectedHtml.length, "bytes");
