# HelloCommunity — UniVenture coursework project

Location-aware discovery for UM students. Track: **Campus Life & Student Services**. SDG 4: finding educational opportunities; SDG 11: discovering local community activities.

This project includes a Java Scanner console, localhost JSON API, and interactive liquid-glass web dashboard with a real Three.js globe. **It is a local demonstration, not a deployed service.** The three seeded events are fictional and labeled `DEMO_FIXTURE`. Live Luma/Tavily discovery is not implemented. Mapbox integration requires a public token; without one, the dashboard displays an explicit unavailable-map state. The dashboard redesign is in progress; some supporting design documents still describe the earlier backend stage.

## Run on Windows

Install a JDK 17 or later. Set `JAVA_HOME` to your preferred JDK. From this directory:

```powershell
./run.ps1          # build and run the Scanner console
./run.ps1 -Web     # build and start the dashboard and localhost HTTP API
./build.ps1 -Test  # compile and run implemented core and web tests
```

The scripts use `JAVA_HOME`, the detected local JDK 27, or `java`/`javac` from PATH in that order. Sources compile with `--release 17`; no third-party Java dependencies or API keys are needed for the offline demonstration. Open `http://127.0.0.1:8080` for the dashboard. Unimplemented provider test contracts are retained separately in `tests/pending/` and are not counted as passing tests.

For a standard IDE/NetBeans Java project, use `src` as the source root, `tests` as an additional test source root when running the harness, `hellocommunity.Main` as main class, and the repository directory as the working directory. Set source/target to 17 and UTF-8. `jdk.httpserver` is a built-in JDK module. No Maven or Gradle setup is required. Command-line compile/runtime is verified; a NetBeans GUI import has not been exercised.

## Console demonstration

Choose **1 Student** or **2 Admin**. Both can browse, search, save/unsave, change interest/time-zone preferences, request recommendations, match free time and start the API. Admin additionally has add, full-record edit, delete and text report actions. `0` returns or quits. Invalid input returns to the menu. EOF exits.

The record editor shows defaults. Enter retains a default; `-` clears optional values. Dates in event records are ISO instants such as `2026-12-01T02:00:00Z`; free-time console inputs use local date/time in the user's zone. Missing cost is unknown, not free. Unknown coordinates cannot match radius filters. Seeded fixtures intentionally have no coordinates. An admin can enter independently verified coordinates for a local record.

## Data and configuration

`data/` holds local `.txt` files, the AI log and generated reports. Data reloads on restart. One application process holds a lock on the directory. Malformed files stop startup and remain untouched; repair a copy using [FILE_FORMATS.md](FILE_FORMATS.md). Back up `data/` before manual repair. No silent repair or reseeding occurs for a malformed events file.

AI is optional at runtime: copy `config.example.txt` to `config.txt`, set a chat-completions endpoint, account-supported model and key. The key is read only by Java. Missing configuration produces an explicit deterministic fallback. Do not commit `config.txt` or `data/`. See [INTEGRATIONS.md](INTEGRATIONS.md).

## Local-only security model

Demo role selection is available only to the console operator. HTTP binds to loopback and requires random, per-start bearer tokens for personal/admin operations. `--web` prints both capabilities to the local terminal; console Start web prints only the selected role's token. Tokens are not passwords and are not persisted. Host and Origin checks reject cross-site requests. No real account/password system is claimed. Do not reverse-proxy, expose, or deploy this demo as a multi-user application.

## Evidence and remaining work

- [ASSIGNMENT_COMPLIANCE.md](ASSIGNMENT_COMPLIANCE.md): supplied rules and exact weekly topic mapping.
- [API.md](API.md): endpoints, examples and error contracts.
- [TEST_REPORT.md](TEST_REPORT.md): executed verification and limits.
- [ARCHITECTURE.md](ARCHITECTURE.md), [FILE_FORMATS.md](FILE_FORMATS.md): implementation design.
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md): backend and later product stages.
- [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md): the four submission items are still unspecified by the supplied rules.
