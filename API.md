# Local demo API

Run `./run.ps1 -Web`. Base URL: `http://127.0.0.1:8080`. Root returns a text introduction. The console prints random student/admin bearer tokens on this local machine. No cookies, shared passwords or CORS. Tokens expire when the process stops. Send `Authorization: Bearer TOKEN` on protected routes and `Content-Type: application/json` on JSON bodies.

| Method / route | Access | Request / response |
|---|---|---|
| GET /api/health | Public loopback | Safe demo and provider states; configured AI is still LIVE_UNVERIFIED |
| GET /api/events | Public loopback | JSON event array; query filters below |
| GET /api/events/{id} | Public loopback | Full event record, or 404 |
| GET /api/events/{id}/provenance | Public loopback | Original records matching canonical event |
| POST /api/events/refresh | Admin | 503 because live adapters unavailable; 429 if repeated within 30 seconds |
| GET /api/saved | Authenticated | Only that user's extant saved events |
| POST /api/saved | Authenticated | `{"id":"demo-1"}`; idempotent save |
| DELETE /api/saved/{id} | Authenticated | Idempotent unsave |
| GET /api/preferences | Authenticated | id, role, interests, zone |
| PUT /api/preferences | Authenticated | `{"interests":"education,technology","zone":"Asia/Kuala_Lumpur"}` |
| POST /api/recommendations | Authenticated | `{"question":"Explain the best candidates"}`; events, message, aiGenerated |
| POST /api/ai/ask | Authenticated | Same grounded recommendation workflow, not unrestricted model access |
| POST /api/free-time | Authenticated | `{"from":"2026-12-01T02:00:00Z","to":"2026-12-01T05:00:00Z"}`; events plus limitations note |
| POST /api/admin/events | Admin | Full local record body; requires id, title, start |
| PUT /api/admin/events | Admin | Full replacement record including id, title, start |
| DELETE /api/admin/events | Admin | `{"id":"local-1"}` |
| GET /api/admin/report | Admin | Generates file and returns text attachment |

Event fields: id, title, source, sourceUrl, organizer, description, start, end, zone, venue, address, latitude, longitude, locationVerified, category, price, currency, registrationUrl, retrievedAt, cancelled. Unknown numeric/end values are JSON null. Admin source is always LOCAL_ADMIN and retrievedAt is set by Java; other optional fields default to empty/unknown/false, category to other and zone to Asia/Kuala_Lumpur. Explicitly send all desired values on PUT. Event URLs must use HTTP(S).

Discovery, recommendation and free-time routes accept query parameters: `from`, `to` (ISO instants, half-open interval), `days` (7/14/30, default 14), `q`, `category`, `lat`, `lon`, `radiusKm` (above 0 and at most 50), `freeOnly` (true/false). A radius requires both coordinates. Empty or unverified locations never meet a radius constraint. Only a known zero price satisfies freeOnly. Calendar window default uses Kuala Lumpur for public events, or the authenticated user's zone for personalized routes. Unknown-duration events can appear in discovery but are excluded from confirmed free-time overlap. Past/cancelled events are excluded by the requested date window; explicit historical ranges are allowed.

Successful reads/mutations return 200 JSON, except the text report. Errors are `{"error":"safe message"}`: 400 invalid fields/JSON, 401 missing/invalid bearer, 403 wrong role/origin/host, 404 unknown route/detail, 405 wrong method, 413 body over 32,768 bytes, 414 URI over 4,096 chars, 415 wrong content type, 429 refresh limit, 500 local operation failure, 503 live adapters unavailable. No endpoint exposes configuration or raw provider error bodies.

For free-time, body `from/to` supplies the default date filter, including dates beyond the radar window. Explicit query `from/to` can narrow that slot; the `days` selector does not impose a second implicit window on it.

Example PowerShell (replace the token locally):

```powershell
$headers = @{ Authorization = 'Bearer TOKEN_FROM_LOCAL_TERMINAL' }
Invoke-RestMethod http://127.0.0.1:8080/api/events
Invoke-RestMethod http://127.0.0.1:8080/api/saved -Method Post -Headers $headers -ContentType application/json -Body '{"id":"demo-1"}'
Invoke-RestMethod http://127.0.0.1:8080/api/ai/ask -Method Post -Headers $headers -ContentType application/json -Body '{"question":"Compare the sample workshops"}'
```
