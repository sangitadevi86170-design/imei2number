# IMEI TrackPro — Direct No-Login IMEI-to-Mobile Tracker

A high-performance, single-page Web Application for tracking active mobile numbers from 15-digit device IMEIs via a private Firebase Realtime Database (RTDB) backbone (`gsmanwarul`).

Designed with zero build steps, zero external npm dependencies, and 100% responsive Vanilla HTML5/CSS3/JavaScript, ready for instant one-click deployment to **Netlify**, **Vercel**, or **GitHub Pages**.

---

## 🚀 Key Features

- **No-Login Direct Access:** Zero login screens, zero user database friction. Visitors land immediately on the live tracking terminal.
- **Protected Private Firebase RTDB (Backend-Only):**
  - Configured securely via `.env` (`RTDB_BASE_URL`) and Vercel Environment Variables — never exposed in frontend code.
  - Automated RTDB Identity confirmation at `/rtdb_identity.json`.
  - Additive signatures in every request payload: `"rtdbSignature": "Development by gsmanwarul"`, `"developedBy": "[YOUR_DEVELOPER_NAME]"`.
- **Dual Stream Reply Listener (SSE + Polling):**
  - Primary: Real-time Firebase RTDB `EventSource` listening for `put` and `patch` SSE events.
  - Fallback: Concurrent 750ms polling loop ensuring zero dropped responder updates.
- **Robust Responder Data Parser:** Supports all responder key aliases (`activeNumber`, `phoneNumber`, `carrier`, `circle`, `deviceBrand`, `imsiMasked`, etc.).
- **Live 90-Second Radar Scanner:** Cyberpunk glassmorphism radar animation with live countdown (`89s -> 1s`), dynamic stage updates, and cancellation controls.
- **Customizable Branding:** Modify Website Title and Developer Name directly in code or live via the on-page Settings modal (`⚙️`).
- **Export Stamped Intelligence Reports:** Copy or download `.txt` formatted reports stamped with `Developed by [DEVELOPER_NAME] | RTDB: gsmanwarul`.
- **Local Query History:** Stored in browser `localStorage` with quick reload and delete options.
- **Built-in Testing Assistant:** Includes a "Test Responder" simulation button to test the full SSE & Polling pipeline without needing an active responder daemon.

---

## 📁 Project Structure

```
├── index.html              # Protected production UI (encoded + @FindToMyName guard)
├── api/
│   ├── _rtdb.js            # Shared RTDB & alias normalizer (hidden on Vercel)
│   ├── track.js            # POST/GET /api/track endpoint
│   └── status.js           # GET /api/status endpoint
├── vercel.json             # Vercel routing & security headers
├── .vercelignore           # Keeps src/ & build scripts off Vercel
├── src/index.html          # Editable source file (excluded from Vercel)
├── build-protected.js      # Rebuilds protected index.html from src/index.html
├── database.rules.json     # Firebase Realtime Database security rules
└── README.md               # Documentation and deployment guide
```

---

## 🌐 Vercel REST API Endpoints

### 1. Start Tracking (`POST` or `GET /api/track`)
```http
GET /api/track?imei=354123098765432
```
Or `POST /api/track` with JSON:
```json
{
  "imei": "354123098765432",
  "activationDate": "12-03-2025",
  "wait": false
}
```
- Returns `202` with `requestId` (`req_...`) and `statusUrl`.
- Pass `?wait=true` to wait up to `7.5s` for immediate replies before returning `requestId`.

### 2. Check Result (`GET /api/status`)
```http
GET /api/status?requestId=req_1733689720000
```
- Returns normalized JSON with `activeNumber`, `carrier`, `circle`, `brand`, `model`, `networkType`, `imsiMasked`, and `activationDate`.

### Optional API Key Protection & `.env` Setup
All sensitive and configurable settings are stored in **`.env`** (see **`.env.example`**) and are never hardcoded in the API or frontend:
- `RTDB_BASE_URL` (private Firebase RTDB URL — backend-only!)
- `RTDB_OWNER`, `RTDB_SIGNATURE`, `WEBSITE_NAME`, `DEVELOPER_NAME`
- `DM_HANDLE`, `DM_URL`
- `API_KEY` (leave empty for open access, or set a secret key to require `x-api-key` / `?apikey=`)
- `ENABLE_SIMULATOR` (`false` by default; set `true` only during testing)

When deploying to **Vercel**, copy these variables from `.env` into **Vercel Dashboard → Project Settings → Environment Variables**.

### Rebuilding Protected `index.html` After Edits
If you edit `src/index.html`, regenerate the protected `index.html` by running:
```bash
node build-protected.js
```

---

## ⚙️ Configuration & Customization

The portal is pre-configured with:
- **Default Website Name:** `IMEI TrackPro`
- **Default Developer / Brand Name:** `gsmanwarul`
- **RTDB Owner:** `gsmanwarul`
- **RTDB Signature:** `Development by gsmanwarul`

To change the default website, developer name, or DM handle permanently:
1. Update the values in `.env` (see `.env.example`) and run `node build-protected.js`.
2. Or click the **⚙️ Settings** icon in the top navigation bar inside your browser to customize locally.

---

## 🔒 Firebase Realtime Database Rules

Ensure your Firebase Realtime Database rules (`database.rules.json`) are applied in the [Firebase Console](https://console.firebase.google.com/):

```json
{
  "rules": {
    "tracking_requests": {
      ".read": true,
      ".write": true
    },
    "rtdb_identity": {
      ".read": true,
      ".write": true
    }
  }
}
```

---

## 🌐 Deployment Instructions

### Option 1: Netlify (Drag & Drop or Git)
1. Go to [Netlify Drop](https://app.netlify.com/drop).
2. Drag and drop the folder containing `index.html`.
3. Your site is instantly live with free SSL and global CDN!

### Option 2: Vercel
1. Install Vercel CLI (`npm i -g vercel`) or push the folder to a GitHub repository.
2. Run `vercel` in the folder or import the repository in [vercel.com](https://vercel.com).
3. Zero build settings needed (static deploy).

### Option 3: GitHub Pages
1. Push this folder to a GitHub repository.
2. In the repository settings, go to **Pages**.
3. Set the Branch to `main` (or `master`) and directory to `/ (root)`.
4. Click **Save** — the website will be deployed to `https://<username>.github.io/<repo-name>/`.

---

## 🧪 Testing the Live Pipeline

1. Open `index.html` in any modern web browser (or serve it with a local web server e.g. `npx serve` or Python `python -m http.server 8080`).
2. Verify the top right status indicator shows **"RTDB Connected (asia-southeast1)"** with a pulsing green dot.
3. Click **"🎲 Fill Sample IMEI"** (or enter any 15-digit numeric IMEI).
4. Click **"Track Mobile Number"**:
   - The UI enters the **90-second radar scanning mode**.
   - A unique request ID `req_<timestamp>` is created and written to Firebase RTDB at `/tracking_requests/<requestId>.json`.
   - The dual listener (EventSource + 750ms Polling) activates.
5. If testing without an external responder node running, click **"🧪 Test Responder"**:
   - Injects a live mock responder payload into the active request node.
   - The dual listener immediately detects the update and displays the verified Result Card with mobile number, carrier, telecom circle, and hardware details!
6. Click **"Copy Report"** or **"Download Report"** to verify the developer stamp.

---

## 🛡️ License & Attribution

- Backbone Architecture: `gsmanwarul`
- Signature: `Development by gsmanwarul`
