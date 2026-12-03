# HelloCommunity — Remote Deployment & Setup Guide

## 1. Architecture Overview

HelloCommunity has two parts:
- **Browser Frontend (`web/`):** Dark-mode Campus Opportunity Atlas (`index.html`, `styles.css`, `globe.js`, `app.js`).
  - When served by the local Java backend (`http://127.0.0.1:8080`), it calls `/api/*` directly.
  - When hosted statically on **Vercel**, it detects that `/api/health` is unavailable and runs in **Vercel Static Demo** mode using `DEMO_FIXTURE` records and browser `localStorage`.
- **Java 17 Backend (`src/hellocommunity/`):** `com.sun.net.httpserver.HttpServer` with UTF-8 `.txt` persistence (`data/`). Because Vercel does not run persistent Java `HttpServer` processes, the Java backend runs locally (`./run.ps1 -Web`) or on a Java/Docker host (Render, Railway, Fly.io).

## 2. Deployed Vercel Site

- **Vercel Project:** `bh-feeb/hellocommunity`
- **Production URL:** `https://hellocommunity-nine.vercel.app`
- **Config File:** `vercel.json` (`"outputDirectory": "web"`)

> Note: Vercel Deployment Protection (`vercel_authentication`) is enabled on the team by default. Visitors will be prompted to sign in to Vercel unless you disable Deployment Protection in **Vercel Dashboard → Project Settings → Deployment Protection**.

## 3. Re-deploying to Vercel from CLI

1. Ensure you are logged in to Vercel CLI:
   ```powershell
   vercel whoami
   # If not logged in:
   vercel login
   ```
2. Deploy updates to production:
   ```powershell
   vercel --prod --yes
   ```
3. Verify the live deployment (even with Deployment Protection enabled):
   ```powershell
   vercel curl https://hellocommunity-nine.vercel.app
   ```

## 4. Running Locally (Full Java Backend + Frontend)

1. Compile and run all automated tests (70 core checks + 18 web app contract checks):
   ```powershell
   ./build.ps1 -Test
   ```
2. Start the local Java web server (`http://127.0.0.1:8080`):
   ```powershell
   ./run.ps1 -Web
   ```
3. (Optional) Copy `config.example.txt` to `config.txt` to configure ILMUCode AI, Luma MCP, Tavily MCP, or Mapbox tokens. Never commit `config.txt`.

## 5. Hosting the Java Backend Remotely (Optional)

If you later want the live Java API (`/api/*`) hosted remotely alongside Vercel:
1. Update `WebServer.java` to bind `0.0.0.0` (instead of `127.0.0.1`), read `PORT` from `System.getenv("PORT")`, and allow your Vercel origin in the `Host` / `Origin` checks.
2. Containerize with a `Dockerfile` using `eclipse-temurin:17-jdk` that compiles `src/hellocommunity/*.java` and runs `java -cp out hellocommunity.Main --web`.
3. Deploy the container to a Java/Docker host (e.g., Render, Railway, or Fly.io) and point `web/app.js` API calls to that backend URL.
