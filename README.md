# Soil Testing Portal

**Soil Testing Portal (Appointment & Report Access)** — Smart soil diagnostics, multi-role portals (Farmer, Testing Center, Admin), 10 regional languages, Farmer Marketplace, GPS Weather & Nearby Labs Map, mobile-ready responsive UI, HTTPS deployment support, and SQLite database (`agri.db`).

## Prerequisites
- **Node.js v22+** (uses built-in `node:sqlite`, `node:http`, `node:https` — no external `npm install` packages required)

## Start Locally (Desktop & Mobile LAN)
```powershell
npm start
```
- **Desktop:** Open `http://localhost:3000`
- **Mobile Phone on the same Wi-Fi:** On startup, the server prints your `Mobile LAN URL` (for example `http://192.168.1.15:3000`). Open that URL in Chrome or Safari on your phone.

---

## Deploying for HTTPS

`server.js` automatically detects HTTPS (`req.socket.encrypted` or `X-Forwarded-Proto: https`), sets `Secure` on session cookies, sends `Strict-Transport-Security` + security headers, and binds to `0.0.0.0`.

### Option 1: Free Cloud PaaS HTTPS (Render / Railway / Fly.io)
1. Push this project folder (`e:\CMRIT`) to GitHub.
2. Create a new Web Service with Start Command `npm start` (or use the included `Dockerfile`).
3. The platform provides a live **HTTPS** URL automatically (`https://...`).

### Option 2: Custom Domain with Automatic Let's Encrypt HTTPS (Caddy)
1. Point your domain's DNS `A` record to your server IP.
2. Run `npm start` on port `3000`.
3. Update `yourdomain.com` in [Caddyfile](Caddyfile) and run:
```bash
caddy run --config Caddyfile
```
Caddy automatically provisions and renews TLS certificates and serves your portal over `https://yourdomain.com`.

### Option 3: Direct Node.js HTTPS Server (Own SSL Certificates)
Provide your certificate and private key paths (`fullchain.pem` / `privkey.pem` from Let's Encrypt or local mkcert):
```powershell
$env:SSL_CERT_PATH="C:\certs\fullchain.pem"
$env:SSL_KEY_PATH="C:\certs\privkey.pem"
$env:HTTPS_PORT="3443"
$env:HTTPS_REDIRECT="true"
node server.js
```

---

## Account Credentials (Seeded in `agri.db`)

| Role | Name | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Dr. Arjun Verma | `admin@agripulse.com` | `Admin@123` | View all User Login History (`SUCCESS`, `SIGNUP`, `FAILED`), edit any profile, manage Soil Testing & Crop records, inspect & export all SQLite tables |
| **Testing Center** | AgriLab Soil Testing Center (Verified) | `lab@agripulse.com` | `Lab@123` | View assigned farmer soil samples, collect samples, mark **Sample Collected**, enter lab pH/NPK readings, update status (`Pending` → `Sample Collected` → `Testing In Progress` → `Completed` / `Action Needed`), edit center profile |
| **Testing Center** | Kolar District Soil Health Lab (Verified) | `kolarlab@agripulse.com` | `Lab@123` | Same Testing Center Portal features |
| **Farmer** | Ravi Kumar | `ravi@agripulse.com` | `Farmer@123` | Select a verified Testing Center and book soil sample pickups, view/print NPK reports, edit Farmer Profile, manage Farmlands/Crops, buy/sell/trade wholesale in Marketplace, view Weather & GPS Map |
| **Farmer** | Lakshmi Devi | `lakshmi@agripulse.com` | `Farmer@123` | Same Farmer Portal features |

> New **Farmer** and **Soil Testing Center** accounts can register anytime via **Sign Up (Register)**. Newly registered Testing Centers start as `Pending` and must be **Approved** by an Admin under **Admin Portal → Testing Centers** before they can sign in or be selected by farmers during soil test booking.

---

## How to Verify Database Storage (`agri.db`)

### Option 1: Inside the Admin Portal (Browser UI)
1. Sign in as **Admin** (`admin@agripulse.com` / `Admin@123`).
2. Open **Admin Portal** → **User Login History** to verify every login/signup/failed event.
3. Open **Database & Export** and click **Inspect Rows** on any table (`login_history`, `users`, `farmer_profiles`, `soil_tests`, `crop_records`, `marketplace_listings`, `marketplace_orders`) to view live stored rows from `agri.db`.

### Option 2: Terminal Query (Node.js)
```powershell
node -e "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync('./agri.db'); for (const t of ['users','login_history','farmer_profiles','soil_tests','crop_records','marketplace_listings','marketplace_orders']) { console.log(t, db.prepare('SELECT COUNT(*) AS count FROM ' + t).get()); }"
```
