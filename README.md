# IMEI TrackPro — Pure Node.js REST API

A lightweight, zero-dependency Node.js REST API for IMEI-to-Mobile lookup powered by a private Firebase Realtime Database (RTDB) backbone — built for **Render**.

---

## 📁 Project Structure

```
├── server.js               # Node.js HTTP server (Render entrypoint)
├── api/
│   ├── _rtdb.js            # .env config loader, auth, RTDB & alias normalizer
│   ├── track.js            # GET/POST /api/track (auto-waits up to 90s)
│   └── status.js           # GET /api/status
├── render.yaml             # Render Web Service blueprint
├── package.json            # Start script (node server.js) & Node >=18 engine
├── .env.example            # Environment variables template
├── .gitignore              # Keeps .env & private files out of Git
├── database.rules.json     # Firebase RTDB security rules
└── README.md               # API & deployment guide
```

---

## 🌐 REST API Endpoints

### 1. Track IMEI (`GET` or `POST /api/track`)
- **Direct Auto-Wait Mode (Default — waits up to 90s and returns full `SUCCESS` JSON):**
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

### 3. Health Check (`GET /healthz`)
Returns `200 OK` JSON for Render health monitoring.

---

## 🚀 Deploy on Render

1. Push this repository to GitHub (`.env` is ignored).
2. Open [Render Dashboard](https://dashboard.render.com) → **New + → Web Service** → select your repository.
3. Settings:
   - **Runtime:** `Node`
   - **Build Command:** `npm install` *(or leave empty)*
   - **Start Command:** `node server.js`
   - **Health Check Path:** `/healthz`
4. Under **Environment → Add from .env**, paste your variables from `.env` (including `RTDB_BASE_URL` and `API_KEY`).
5. Click **Create Web Service**.
