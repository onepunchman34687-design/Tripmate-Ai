# TripMate AI - project progress

Last verified: 2026-12-09 (Asia/Calcutta)

## Current provider setup (2026-12-21)

- AI provider: Groq only. Gemini code, settings, and env keys are removed.
- External API keys: `GROQ_API_KEY`, `AVIATIONSTACK_API_KEY`, `TAVILY_API_KEY`.
- PostgreSQL replaces Supabase for trips and planner checkpoints. Set `DATABASE_URL`. Without it, trips fall back to browser storage.
- Supabase auth, account UI, migrations, and env keys are removed.
- Added `GET /api/flights/search`, `GET /api/research/travel`, trip CRUD under `/api/trips`, and checkpoint endpoints under `/api/planner/checkpoints`.
- Tests: frontend 79 passed, backend 73 passed. Build and lint passed.
- PostgreSQL was not tested live because no PostgreSQL server is installed on this computer.

## Repository assessment

The project began as a Vite + React + TypeScript starter with frontend dependencies already present. The backend initially had only a Python virtual environment. A FastAPI foundation, initial Supabase/Postgres migration, product UI, tests, and setup documentation have since been added.

`frontend/index.html` was checked and rewritten as one canonical UTF-8 HTML document. It contains exactly one `html`, `head`, and `body` element and retains the TripMate AI description, theme color, title, and React entry point.

## Verified checks

- `frontend`: `npm run build` passed (TypeScript and Vite production build).
- `frontend`: `npm run lint` passed.
- `backend`: pinned `requirements.txt` dependencies are installed in the local virtual environment; `pip check` reported no broken requirements.
- `backend`: `pytest -q` passed: 15 tests. One upstream Starlette deprecation warning was emitted by its TestClient dependency.
- Python `compileall` passed for backend app and test modules.
- Local dev servers started successfully: Vite served `http://127.0.0.1:5173/` with HTTP 200; FastAPI health returned `ok` at `http://127.0.0.1:8000/api/health`; budget API returned an estimated total with `estimated` provenance.
- HTML structure check found exactly one document root, head, and body.
- Repository scan found no matching API-key or token patterns and no `.env` files. Environment examples contain blank credentials. The workspace files are currently untracked in Git, so there are no project files committed yet.

### Review pass (2026-12-09)

- Rechecked `frontend/index.html`: one HTML document and one `#root` application mount, with the TripMate AI title, description, and theme metadata intact.
- Re-ran `npm run build` and `npm run lint`: both passed.
- Re-ran backend `pytest -q`: 15 passed, 0 failed; the same Starlette TestClient deprecation warning remains.
- Re-ran Python compilation and `pip check`: passed.
- Verified frontend HTTP 200 and a budget POST HTTP 200 with CORS for the configured `http://localhost:5173` origin; FastAPI health returned `ok` and the response estimate was 17,820 INR.
- No test failures were found. The remaining product tasks below are unfinished scope, not regressions from this review.

### AI itinerary integration pass (2026-12-09)

- Implemented Gemini Flash primary and Groq fallback providers with configurable model IDs, timeout, bounded retries with backoff, Pydantic validation, and sanitized provider errors.
- Gemini/Groq model IDs and OSRM/Open-Meteo service URLs are configurable in backend settings; live credentials are operator-provided.
- Added `POST /api/planner/itineraries`; `/api/planner/proposals` remains an alias. The React planner submits to FastAPI and displays loading, provider errors, and validated itinerary results while preserving local trip saving.
- The LLM returns itinerary content only. Python calculates category, total, per-person, and daily estimates; category amounts carry `estimated` provenance. No hotel, flight, or booking prices are produced.
- Automated provider tests use mocks and HTTPX `MockTransport`; they make no provider API calls and consume no credits.
- Frontend build and lint pass. Backend suite passes: 15 passed, 0 failed. Locally, the frontend returned HTTP 200, CORS preflight passed from the configured origin, FastAPI health returned `ok`, and itinerary generation returned HTTP 503 because no provider credentials are configured.
- No real Gemini/Groq request has been made, so live AI generation is implemented but not yet verified with provider credentials.

## Implemented

- Responsive landing page, destination card search, favourites, planner, and browser-local saved trip list.
- Planner budget display calls the Python API; financial calculations are not duplicated in frontend code.
- FastAPI settings, health, budget, proposal, and Nominatim search endpoints with validated inputs and safe provider failure behavior.
- Initial Postgres tables and owner-focused RLS policies.
- README, environment examples, requirements, and backend tests.

## Remaining work

- [x] Supabase client authentication, profile lifecycle, and account-backed trip persistence.
- [x] Configurable Gemini/Groq provider adapters and structured itinerary generation with mock-tested fallback.
- [ ] Add provider credentials and successfully verify real AI generation; itinerary editing and day regeneration.
- [x] Leaflet map, OSRM routing, Nominatim-selected coordinates, nearby OpenStreetMap discovery, and coordinate-based weather.
- [x] External hotel/flight search links. Actual partner inventory and bookings remain pending credentials and commercial/provider access.
- [ ] Persistent destination/itinerary pages beyond the current destination detail modal and planner modal, itinerary persistence, frontend interaction tests, deployment setup, and production security/performance review.

Budget outputs are estimates from planning baselines, not live quotes. AI-generated place, food, and activity ideas are suggestions, not independently verified destination facts. Destination cards are editorial inspiration; they are not a verified destination database. No booking functionality is connected.

### Maps, weather, places, and account pass (2026-12-09)

- Added responsive Leaflet maps with OSM tiles, verified Nominatim coordinates, loaded Leaflet marker assets, popups, OSRM routes, and selectable route stops.
- Added destination guide modals from discovery cards with a map, nearby places, and weather.
- Added nearby OpenStreetMap attractions; selecting a named place adds it to day one and the route.
- Added Open-Meteo current and daily forecasts based on destination coordinates. Selected-date forecasts beyond the 16-day provider horizon are rejected clearly.
- Added Supabase email/password sign-up/sign-in, auth state, profile trigger, and RLS-backed trip create/read/update/delete. Local storage remains available without account configuration or while signed out.
- Added external Booking.com and Google Flights search links without displaying or fabricating inventory.
- Replaced credential-like values in `frontend/.env.example` with blank values. Live provider requests remain unverified because credentials are not configured.
- Backend tests cover mocked provider adapters and endpoints for routes, destination search, weather, nearby places, budget, AI providers, and validation. Tests do not call live third-party services.
# Travel data provider status (December 2026)

- Added `POST /api/travel/search-links`, integrated into the generated itinerary UI. It returns outbound Booking.com hotel/car, Google Flights, redBus, IRCTC, Indian Railways enquiry, and Google Maps transit links.
- The response explicitly states that live inventory is false. The UI labels provider links and labels Indian rail live data unavailable. No fare, seat, room, bus, or rental inventory is fabricated.
- Live inventory remains pending provider authorization: Booking.com Demand API requires a Managed Affiliate Partner account, affiliate ID and API token. IRCTC information/ticket APIs require partner approval. No authorized train, bus, flight, or hotel inventory API credentials are configured.
- Verified official documentation: [Booking.com Demand API overview](https://developers.booking.com/demand/docs/getting-started/overview), [Booking.com authentication](https://developers.booking.com/demand/docs/development-guide/authentication), [IRCTC PSP policy](https://contents.irctc.co.in/en/B2C_PSP_Policy_other_than_Startup_MSME.pdf).

## Reliability and production-readiness pass (2026-12-09)

- Budget estimates now list assumptions, round to a supported unit, use all eight travel styles, convert currencies at a fixed labelled planning rate, and explain over-budget drivers. The LLM still returns no monetary values.
- Destination discovery uses real Nominatim results with debounce, in-memory caching, loading, empty, error, and retry states. Curated cards are labelled as editorial inspiration.
- Itineraries can be edited, and one day can be regenerated without losing edits on other days. Provider day counts are validated; malformed output and provider failures show safe errors with retry.
- Saved trips keep the itinerary, edits, currency, and selected coordinates in `trips.trip_data`. The browser validates the payload through `POST /api/trips/validate` when the API is reachable and still saves locally when it is not.
- Supabase update and delete calls are filtered by both trip id and `owner_id`. Migration 003 hardens RLS, grants, `updated_at`, and owner immutability.
- Provider calls use bounded timeouts and retries, caches, configurable URLs, and public attribution. `/api/health` and `/api/providers` expose no secret values.
- Frontend tests: 38 passing across 6 files (validation, saved-trip merge, destination search states, estimates, itinerary editing/errors, planner validation and saving). Backend tests: 58 passing, mocked providers only.
- `npm run build`, `npm run lint`, `npm test`, and `pytest` all passed locally. Live Supabase, Gemini, Groq, and public provider calls were not exercised.
- Removed leaked key values from environment examples and deleted the populated backend `.env`. Rotate those keys. Removed unused starter assets, the starter frontend README, and unused `react-router-dom` and devtools packages.

### Still open

- Verify a live AI request with operator credentials and a model available to that account.
- Run the Supabase migrations on a real project and test two-user RLS isolation.
- No live inventory, pricing, or booking provider is connected.

## Browser API-key flow fix (2026-12-09)

- CORS now allows `X-Gemini-Api-Key` and `X-Groq-Api-Key`, plus `OPTIONS`. A browser preflight request with `content-type, x-gemini-api-key, x-groq-api-key` returns HTTP 200 and echoes both custom headers.
- The planner endpoint no longer writes browser keys to the shared backend settings object. Request keys are passed as local arguments to `generate_itinerary` and `configured_providers`, then dropped after the request. Two requests at the same time cannot overwrite each other's keys. The old per-request fields were removed from `Settings`.
- Fallback per provider: a browser key wins when it is present and not blank. When it is absent or blank, the server key is used. `Gemini only` does not use Groq. `Groq only` does not use Gemini. `Both` (`auto`) tries Gemini, then Groq.
- Backend tests: 75 passed (17 new in `tests/test_api_keys.py`). Frontend `aiSettings` tests cover empty-key fallback headers. No live Gemini or Groq call was made.

## Screenshot fixes: connection error, disclaimers, budget wording, route map (2026-12-09)

- **Connection error / CORS.** The frontend used two different API base URLs (`lib/api.ts` defaulted to `http://localhost:8000` while the map used its own copy) and several components rendered the raw error kind (`connection`) instead of a readable message. `lib/api.ts` is now the single API client: default `http://127.0.0.1:8000`, `VITE_API_BASE_URL` override, typed `ApiError` kinds (`connection`, `timeout`, `ai_not_configured`, `provider`, `client`, `server`, `unknown`), and `messageForApiError()` with a distinct message per case (connection, timeout, 503 AI-not-configured, 502 provider failure, 422 invalid input, other HTTP). Trip form values are kept after failure and Retry resubmits the same details. In non-production development without `CORS_ALLOW_ORIGINS`, the backend also allows the localhost/127.0.0.1 variants on ports 5173 and 5174, so `http://127.0.0.1:5174` works; production and explicit origins stay exact, never `*`.
- **Duplicate travel-search disclaimer.** `TravelSearchLinks` rendered the backend `message` and its own static text with the same “has not checked prices…” wording twice. The backend `message` and the static copy are no longer rendered; one visible explanation remains above the list, and the separate “Following a link does not complete a booking” notice stays under the list. A component test asserts the phrase appears exactly once.
- **Budget wording.** “computed for 12 unit(s)” is gone. Backend over-budget drivers and the budget card now say e.g. “for 2 traveller(s) over 6 days”, “for 6 day(s), one room”, and “10% of subtotal”, matching the backend quantities (transport = travellers, accommodation = days for one room, food and local activities = traveller-days, reserve = 10% of subtotal). Amounts and the “rough planning estimate, not a live quote” label are unchanged; no destination-specific pricing was invented.
- **Route map in the planner.** The planner now shows the map as soon as both the starting point and destination are selected geocoded results, independent of itinerary generation. Typed-but-unselected locations show a “select a result” prompt instead of a map. `TripMap` uses the shared API client with the real backend contracts (`POST /api/routes/drive`, `GET /api/places/nearby`, `GET /api/weather/forecast`, `GET /api/destinations/search`), aborts stale requests on location change, fits bounds to the route, shows A/B markers, distance, driving time and OSM/OSRM attribution, and keeps route, nearby-place, and weather errors separate so the map stays visible when any one service (or itinerary generation) fails.
- Verified: frontend `npm run build` passed, `npm run lint` passed, frontend tests 58 passed (11 files, including new `api`, `TripMap`, and `TravelSearchLinks` tests plus planner map tests), backend `pytest` 77 passed. After restarting the backend, `GET /api/health` returned `ok` (`ai_configured: false`), the CORS preflight from `http://127.0.0.1:5174` with `x-gemini-api-key`/`x-groq-api-key` returned HTTP 200 and echoed that exact origin, and `POST /api/planner/itineraries` without keys returned the specific HTTP 503 “AI itinerary generation is not configured” message (no live AI call was made).

