# IMEI TrackPro — Protected IMEI-to-Mobile Tracker & REST API

A complete, zero-dependency Node.js Web Application & REST API powered by a private Firebase Realtime Database (RTDB) backbone — designed for one-click deployment on **Render**.

---

## 📁 Clean Project Structure

```
├── server.js               # Node.js HTTP server (Render entrypoint)
├── index.html              # Protected production UI (encoded + @FindToMyName guard)
├── api/
│   ├── _rtdb.js            # .env config loader, auth, RTDB & alias normalizer
│   ├── track.js            # GET/POST /api/track endpoint (supports 90s ?wait=true)
│   └── status.js           # GET /api/status endpoint
├── render.yaml             # Render Web Service blueprint
├── package.json            # Start script (node server.js) & Node >=18 engine
├── .env.example            # Environment variables template
├── .gitignore              # Keeps .env & private files out of Git
├── src/index.html          # Editable source UI
├── build-protected.js      # Rebuilds protected index.html from src/index.html
├── database.rules.json     # Firebase RTDB security rules
└── README.md               # Documentation & deployment guide
```

---

## 🌐 REST API Endpoints

### 1. Start Tracking (`GET` or `POST /api/track`)
- **Direct Auto-Wait Mode (Default — waits up to 90s and returns full `SUCCESS` JSON directly):**
  ```http
  GET /api/track?imei=354123098765432&apikey=YOUR_KEY
  ```
- **Async Mode (pass `wait=false` to get `requestId` immediately):**
  ```http
  GET /api/track?imei=354123098765432&wait=false&apikey=YOUR_KEY
  ```

### 2. Check Status (`GET /api/status`)
```http
GET /api/status?requestId=req_1733689720000&apikey=YOUR_KEY
```
Every response includes normalized telecom details plus `"credits"`:
```json
"credits": {
  "credit": "@TOXIC_ADMINN",
  "developer": "@BotXHere",
  "owner": "@botadminshere"
}
```

### 3. Health Check (`GET /healthz`)
Returns `200 OK` JSON for Render health monitoring.

---

## 🚀 Deploy on Render

1. Push this repository to GitHub (`.env` is automatically ignored).
2. Open [Render Dashboard](https://dashboard.render.com) → **New + → Web Service** → select your repository.
3. Settings:
   - **Runtime:** `Node`
   - **Build Command:** *(leave empty)*
   - **Start Command:** `node server.js`
   - **Health Check Path:** `/healthz`
4. Under **Environment → Add from .env**, paste your variables from `.env` (including `RTDB_BASE_URL` and `API_KEY`).
5. Click **Create Web Service**.

---

## 💻 Local Run & Rebuilding UI

```bash
# Run locally with .env
node server.js

# Rebuild protected index.html after editing src/index.html
node build-protected.js
```
