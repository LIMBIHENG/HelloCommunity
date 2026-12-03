# Integration status

| Provider | Actual status | What exists |
|---|---|---|
| AI chat-completions HTTP | Implemented; localhost protocol verified; live account unverified | AIHelper, configuration, timeouts, bounded reply, nested String JSON extraction, fallback and log |
| Luma MCP | NOT_CONFIGURED / not implemented | No Java transport/auth/tool discovery yet; refresh honestly returns 503 |
| Tavily MCP | NOT_CONFIGURED / not implemented | No verified event extraction or authenticated call |
| Mapbox | NOT_CONFIGURED / not implemented | Backend stores verified/unknown geography; no browser map yet |
| Demo fixtures | DEMO_FIXTURE | Three fictional records with no claimed real coordinates or registration URL |

## AI setup

1. Copy `config.example.txt` to `config.txt` in the working directory.
2. Enter an HTTPS chat-completions-compatible endpoint, a model ID your account supports, and its API key. For a local development server, HTTP is permitted only on localhost/127.0.0.1.
3. Run console Recommendations or POST `/api/ai/ask`. Confirm the generated flag, actual reply and `data/ai_log.txt` entry. Never paste keys into reports or commits.

The implementation sends `model` and `messages` (`system` plus `user`), reads `choices[0].message.content`, and does not stream. This schema was checked against [OpenAI's official Chat API reference](https://developers.openai.com/api/reference/resources/chat) on 17 November 2026. Other compatible providers require their own account/schema validation. No claim is made about ILMUCode API compatibility, available models, free credits, billing or permanent free access. ILMUCode is recommended as a development tool by the coursework rules, not assumed to supply this runtime API.

All model-generation calls route through `AIHelper.ask`. Connect timeout 5 seconds, read timeout 10 seconds; no automatic paid-generation retry. Redirects are disabled to prevent forwarding credentials. Response limit 262,144 bytes; extracted text limit 16,000 characters. Missing key, network/timeout, non-2xx and parse failures raise `AIServiceException`. Each exposed generated reply must first be logged; failure keeps deterministic results with an explicit fallback message.

AI is instructed to explain only supplied candidates and not invent events, dates, cost, locations or URLs. This is grounding guidance, not a guarantee that a model cannot hallucinate. Original structured event records remain authoritative. Fictional fixtures are identified in the prompt. The helper currently does not enforce a structured output schema against arbitrary model prose.

## Later live-event integration work

Before implementing live adapters, verify official Luma/Tavily remote MCP endpoints, actual authenticated tool discovery/search capabilities, schemas, OAuth/session requirements, account rate limits and supported event locality/date fields. Test protocol transport and preserve provenance; do not treat assistant plugins as deployed Java capabilities. No endpoint/tool names or pricing are guessed here. No live-provider claims are made. The current backend is usable offline while these product stages remain unimplemented.
