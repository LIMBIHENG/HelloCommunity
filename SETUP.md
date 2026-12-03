# HelloCommunity — Full Setup & Feature Verification (Evaluator Instructions)

## Overview

HelloCommunity is a WIX1002 Java coursework project with 4 integrated features:

1. **3D Earth Dashboard** — Three.js WebGL globe with clickable event pins
2. **Luma MCP** — Global event discovery via Luma MCP (`https://mcp.luma.com`)
3. **Tavily MCP** — Event search via Tavily MCP (`tvly-36TxN6-U1f6VT6KLWHwS0G5roiOJtnKrfvKRhgPsgadQ69rfq`)
4. **Mapbox** — Satellite mapping via Mapbox GL JS

All data persists in UTF-8 `.txt` files on the Java side; the browser uses **IndexedDB** as its local database cache.

## Step 0: Repository structure

```
src/hellocommunity/     Java source (26+ classes, plain arrays + int counters)
web/                    Browser frontend (HTML/CSS/JS, Three.js globe, Mapbox)
web/idb.js              IndexedDB browser database
config.example.txt      Provider credentials template (DO NOT commit real keys)
data/                   Runtime data directory (created on first run, gitignored)
```

## Step 1: Configure config.txt

1. Copy `config.example.txt` to `config.txt`:
   ```powershell
   copy config.example.txt config.txt
   ```

2. Edit `config.txt` — at minimum configure ILMUCode AI:
   ```
   ai.endpoint=https://api.ilmucode.ai/v1/chat/completions
   ai.model=YOUR_SUPPORTED_MODEL_ID
   ai.key=sk-b891f186f29b48f0b2b92f36aa3872b2db160c3549739382
   ```

3. Optional provider keys (all commented by default — uncomment and fill in):
   ```
   # luma.endpoint=https://mcp.luma.com/events
   # luma.key=YOUR_LUMA_KEY
   # tavily.endpoint=https://api.tavily.com/search
   # tavily.key=tvly-36TxN6-U1f6VT6KLWHwS0G5roiOJtnKrfvKRhgPsgadQ69rfq
   # mapbox.publicToken=pk.YOUR_MAPBOX_PUBLIC_TOKEN
   ```

4. **Never commit `config.txt`** — already excluded by `.gitignore`.

## Step 2: Build and Run

```powershell
# Scanner console (text menu)
./run.ps1

# Web dashboard + localhost HTTP API (3D Earth dashboard)
./run.ps1 -Web

# Compile and run all 67 automated checks
./build.ps1 -Test
```

Open `http://127.0.0.1:8080` for the dashboard.

## Step 3: Feature Verification

### Feature 1 — 3D Earth Dashboard
- Open `http://127.0.0.1:8080` → Dashboard shows a rotating Three.js Earth
- Drag to rotate, arrow keys to rotate, +/- to zoom
- Click a colored event pin → opens event detail
- Unverified events (no coordinates) are not shown as pins
- Endpoint: `GET /api/globe/pins` returns `[{id,title,lat,lon,category,color}]`

### Feature 2 — Luma MCP
- Health: `GET /api/health` returns `"luma":"NOT_CONFIGURED"` until `luma.endpoint` + `luma.key` set
- Fetch: `GET /api/luma/events?lat=3.139&lon=101.6869&radiusKm=50` returns Luma events (empty if unconfigured)
- Sync (admin only): `POST /api/luma/sync` imports Luma events into the local array repository
- Browser IndexedDB (`web/idb.js`) caches events under store `events`

### Feature 3 — Tavily MCP
- Health: `GET /api/health` returns `"tavily":"NOT_CONFIGURED"` until configured
- Search: `GET /api/tavily/search?q=workshop&lat=3.139&lon=101.6869&radiusKm=50` returns Tavily results
- Results cached to IndexedDB under store `provider` with a 15-minute TTL

### Feature 4 — Mapbox Satellite Mapping
- Frontend `map.js` loads Mapbox GL JS with `satellite-streets-v12` style
- Configure `mapbox.publicToken=pk....` in `config.txt`
- Without a token: map shows "Satellite map not configured" fallback, event list still works
- Event markers shown as pins; radius polygon around selected location

### AI Integration (ILMUCode)
- `AIHelper.ask(String)` is the sole AI path via `HttpURLConnection`
- Missing key / network failure → `AIServiceException` → fallback message, program keeps running
- Every AI reply logged to `data/ai_log.txt` before being returned
- Key read from `config.txt`, never embedded in source

## Important Notes

- Real API keys must **never** be pasted into source code, commits, or logs.
- `ai_log.txt` logs only AI replies — no prompts, keys, or user data.
- The application is fully functional without any provider key — deterministic Java features work offline.
- All 67 automated checks must pass: `./build.ps1 -Test`
