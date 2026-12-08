# AquaScout PWA — Aqua Kinza AUV Shark

Progressive Web App (PWA) for **AquaScout**, an Autonomous Underwater Vehicle (AUV) shark designed to support UAE pearl divers and marine conservation.

## Features
- **Auto-loading Start Page:** Opens with *"Welcome to AquaScout"* and transitions automatically to the AUV connection screen without clicking.
- **Connect to AUV:** Displays only **Aqua Kinza** with a dedicated Connect button, connection confirmation (*"Connected"*), and automatic transition to the mission dashboard.
- **Aqua Kinza Mission Control (`dashboard.html`):**
  - Live depth, pressure, water temperature, clarity, and battery telemetry.
  - Pre-programmed underwater route sonar map across pearl-oyster habitat zones.
  - Non-invasive habitat photo capture & research log with JSON export.
  - Built-in **About AquaScout** team reference view.
- **Installable PWA:** Includes `manifest.json`, offline-ready Service Worker (`sw.js`), and icons.

## Run Locally
```bash
python3 server.py
```
Then open `http://localhost:8080`.

## Deploy with GitHub + Railway
1. Push this folder to a new GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial AquaScout PWA"
   git branch -M main
   git remote add origin https://github.com/<your-username>/aquascout-pwa.git
   git push -u origin main
   ```
2. On [Railway](https://railway.com):
   - Click **New Project** → **Deploy from GitHub repo** → select `aquascout-pwa`.
   - Railway automatically detects `railway.json` / `Procfile` and starts `python3 server.py`.
   - Go to **Settings → Networking → Generate Domain** to get your live HTTPS PWA URL!
