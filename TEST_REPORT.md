# Executed verification — 17 November 2026

## Environment

Windows PowerShell; Oracle JDK 27 (`27+35-2325`). Compiler flags: `--release 17 -encoding UTF-8 -Xlint:all`. `javap -verbose build/classes/hellocommunity/Main.class` reported **major version 61** (Java 17 bytecode). No external Java dependencies. Actual execution on a JDK 17 runtime and NetBeans GUI import were not performed.

## Results

| Check | Command/evidence | Observed result |
|---|---|---|
| Compile and full automated suite | `./build.ps1 -Test`; `verification/backend-tests.txt` | **67 checks passed**, exit 0; no compiler warnings |
| Real console process, absent config | `java -cp build/classes hellocommunity.Main --console build/console-smoke` with piped menu inputs; `verification/console-smoke.txt` | Invalid input recovered; student browse/save/list; explicit AI fallback; admin report; clean exit 0 |
| Array-storage audit | `rg -n 'ArrayList\|LinkedList\|HashMap\|HashSet\|TreeMap\|List<\|Map<\|Set<' src` | No matches; manually inspected repository typed arrays/counters |
| Source inventory | `Get-ChildItem src/hellocommunity -Filter *.java` | 26 Java source files, over 20 ordinary classes even excluding records |

The networked tests use a real temporary localhost HttpServer and actual HttpURLConnection/HTTP client traffic. They do **not** contact a live AI/event provider and do not prove model quality. Sandbox loopback restrictions initially blocked these tests; they passed when run with local network permission. Tests use isolated directories under `build/test-data`, never the user's `data/`.

Coverage includes array growth/CRUD/duplicate IDs; escaped UTF-8 restart persistence; malformed-event-file preservation; role polymorphism and forged-role denial; scoped saved records/preferences; Haversine; unknown price/location/duration; positive vs touching time overlap; reports; nested escaped/unicode JSON; missing AI credentials, HTTP non-2xx, malformed/missing content and connection failure; generated-reply log and log-write failure; interactive prompt ordering; API 200/400/401/403/404/413; cross-origin rejection; admin CRUD; future free-time ranges; dedup provenance; Malaysian midnight and DST; concurrent repository writes; and application restart.

## Review and regression evidence

A fresh read-only reviewer found no critical security/data-loss issue and identified two important usability bugs. Both received observed failing tests before fixes:

- Interactive menu printed after a blocking read → prompt now prints first; tested with an input source that asserts output at read time.
- Free-time API body dates silently intersected a default 14-day range → body now supplies the default date filter; tested 40 days in the future.

An additional duplicate-order regression failed before correction: cancelled records could suppress valid duplicate recommendations/free-time matches. Eligibility filtering now precedes deduplication; two regression checks pass.

Deferred minor from review: console summaries omit full descriptions/venue/source links and have no dedicated Details action. Complete records are available via the API. This does not make the future frontend complete.

## Unverified or intentionally deferred

- Live AI credentials/schema/account access, model grounding quality and actual paid generation.
- Timeout fault injection (timeouts are configured in code), very large response/fuzz testing, power-loss durability and multi-file transactions.
- Live Luma/Tavily MCP retrieval, provider dedup against real source data, maps and browser UI/mobile/WebGL behavior (not implemented).
- GUI IDE import, actual JDK 17 runtime, full manual console form coverage and concurrent *HTTP* edit load (repository concurrency and HTTP CRUD are separately exercised).
- Lecturer's four submission items, team registration and any actual submission.

No fabricated screenshots, provider results or external-access successes are included. Raw successful outputs are retained under `verification/`.
