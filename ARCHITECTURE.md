# Architecture

Dependency-free Java 17 source under `src/hellocommunity`. UI/business separation is explicit:

```mermaid
flowchart LR
  ConsoleMenu --> EventService
  WebServer --> EventService
  EventService --> EventRepository
  EventService --> UserRepository
  EventService --> SavedEventRepository
  EventRepository --> FileManager
  UserRepository --> FileManager
  SavedEventRepository --> FileManager
  ConsoleMenu --> RecommendationService
  WebServer --> RecommendationService
  RecommendationService --> RecommendationEngine
  RecommendationService --> AIHelper
  AIHelper --> HttpURLConnection
  AIHelper --> Json
  RecommendationService --> ai_log.txt
```

`Main` owns application lifecycle; `Application` owns the data-directory lock, dependency construction and fictional demo seeding. Both interfaces share one service graph. `Event` is immutable. Repositories keep `Event[]`, `User[]` or `Saved[]` and an integer counter, loop for search and deletion, and copy arrays when capacity grows. There is no database or object serialization.

`User` is abstract, with private final state and overridden `canManageEvents`, `role` and `withPreferences` in `Student`/`Admin`. `EventService` resolves the stored user again before mutations, so a caller cannot elevate a student merely by passing an Admin instance with a student's ID. Reports receive trusted users resolved by the interfaces.

`InputValidator` validates each event entry point. `SearchCriteria` handles half-open date windows, text/category, radius and known-free restrictions. `LocationService` computes Haversine distance. `FreeTimeMatcher` requires confirmed duration and positive overlap. `EventDeduplicator` collapses duplicates for discovery while preserving raw source records. `RecommendationEngine` ranks deterministically by interest, known-free cost, verified distance and time; tie-breakers are start and ID. `RecommendationService` supplies at most five records to AI and catches service/log failures.

`AIHelper.ask(String)` is the sole model-generation request path. `Json` uses local String/char operations and bounded arrays for transient protocol values. It has no external JSON library. `ConfigManager` reads simple arrays of configuration keys/values. `AIServiceException` is the mandatory checked exception.

`WebServer` binds to 127.0.0.1, uses four bounded workers, enforces host/origin checks, request-size limits and ephemeral role tokens. `ApiCodec` maps fields without losing unknown values. `ReportManager` demonstrates 2D arrays while producing actual report totals. Full dashboard/Mapbox/Three.js and authenticated MCP adapters are future stages, not hidden JavaScript replacements for the Java logic.
