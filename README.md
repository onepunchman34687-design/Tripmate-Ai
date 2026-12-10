# TripMate AI

TripMate AI is a trip planner with a React/Vite frontend, a FastAPI backend, and optional
Supabase accounts and trip storage.

It does **not** sell travel, show live prices, or check availability. Budget values are rough
planning estimates. AI itinerary content is suggestions, not verified facts. Hotel, flight,
bus, train, and rental links open external search pages only.

## What works now

- Real destination search through the backend and OpenStreetMap Nominatim, with debounce,
  caching, loading, empty, error, and retry states.
- Curated inspiration cards, shown separately from search results.
- A validated trip form (dates, traveller count, budget, currency, style) checked in the
  browser and again by the API.
- A deterministic budget estimate that lists its assumptions, rounds amounts, and explains
  each main driver when the estimate is above the user's budget.
- AI itinerary generation through Gemini (primary) or Groq (fallback), with schema
  validation, bounded retries, and safe errors.
- An `API` settings panel in the header. It keeps a Gemini key and a Groq key
  separate in `localStorage`. Each key is sent only for the next itinerary requests
  that can use it: Gemini only, Groq only, or Both (`auto`).
  The server uses a browser key for that one request and then drops it.
  If a field is empty, the server key is used. Keys are not stored on the
  backend. The backend allows the `X-Gemini-Api-Key` and `X-Groq-Api-Key`
  headers in CORS.
- Per-day regeneration that keeps edits on other days, and inline activity editing.
- Optional Supabase email/password accounts with owner-only trip storage. A saved trip
  includes the generated itinerary, user edits, and selected coordinates in `trip_data`.
- Local-only trip saving when Supabase is not configured or the user is signed out.
- Map, driving route, nearby OpenStreetMap places, and Open-Meteo weather. The route map
  appears inside the planner as soon as both the starting point and the destination are
  selected geocoded results (with coordinates); it does not wait for itinerary generation.
  Typing a place name without selecting a result shows a prompt to select one — coordinates
  are never invented from plain text. Changing either location refreshes the route, and
  stale route responses are cancelled. Each map part (route, nearby places, weather) can
  fail on its own with a local message; none of them blocks itinerary viewing, editing,
  or saving, and the map stays visible if itinerary generation fails.
- Interactive destination experience: selecting a destination opens a guide with the destination name, region,
  selected trip dates, a map with clickable nearby places (attractions, restaurants/cafes, hotels, landmarks),
  a synchronized place list (selecting a marker or a list item highlights and focuses the same place), and a
  detail card with the provider name, category, location or address when OpenStreetMap has one, description,
  source attribution, and OpenStreetMap/website links. Loading, empty, and local error states keep the rest of
  the page usable when the itinerary, weather, or places service fails.
- Destination photos from Wikimedia Commons with attribution and source links. Venue photos are shown only
  when OpenStreetMap has an `image` tag for that place. Otherwise a neutral fallback is shown; destination
  photos are labelled general and are not presented as pictures of a specific venue.
- Hotels and activities area with external search links (Booking.com and Google Maps) that use the selected
  destination, dates, and traveller count where the provider supports them. No live rates or availability are
  shown because no inventory provider is connected.
- External travel search links with explicit "not checked" labels.

## Estimate model and limits

The budget service uses fixed editorial baselines in INR:

| Category | Baseline | Unit |
| --- | --- | --- |
| Transport allowance | 1800 | per traveller |
| Accommodation | 1600 | per trip day (one room) |
| Food | 750 | per traveller per day |
| Local travel and activities | 550 | per traveller per day |

A style factor (0.65 to 1.55) is applied, then a 10% emergency reserve. Totals are rounded
to the nearest 500 INR (or the nearest 5 for USD, EUR, and GBP). Other currencies use a
fixed planning rate (87 INR/USD, 95 INR/EUR, 110 INR/GBP), **not live exchange rates**.

The model has no destination, season, or provider data. The same baselines apply to every
destination. The UI states this, shows currency, trip length, travellers, style, and price
source, and labels the result as a rough estimate. The LLM does not create, verify, or
return any budget amount.

If no dates are entered, the estimate assumes 3 days and says so.

## Architecture

```
frontend/   React 19 + Vite + TypeScript, Vitest and Testing Library
backend/    FastAPI, Pydantic, httpx; provider adapters in app/llm
supabase/   Postgres migrations with row-level security
```

The browser calls FastAPI for estimates, itinerary generation, destination search, maps,
weather, nearby places, travel links, and saved-payload validation. Server AI keys stay
on the server. A browser key from the API settings panel is sent to the planner
endpoint only, with the `X-Gemini-Api-Key` or `X-Groq-Api-Key` header. The server does
not save it. With Supabase configured, the browser also talks directly to Supabase Auth
and the owner-scoped `trips` table.

## Local setup

Requirements: Node 20+, Python 3.11+, npm.

### Backend

```bash
cd backend
python -m venv .venv
# Windows (Git Bash): source .venv/Scripts/activate
# macOS/Linux:       source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env       # Windows: copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Health: `http://localhost:8000/api/health` · API docs: `http://localhost:8000/docs`.

The API runs without provider keys. Itinerary generation then returns HTTP 503 with a clear
message, and the rest of the app keeps working.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env       # Windows: copy .env.example .env
npm run dev
```

Open `http://127.0.0.1:5173` (or `http://127.0.0.1:5174` — both local Vite ports work in development; see CORS below). The API base URL comes from `VITE_API_BASE_URL`
(default `http://127.0.0.1:8000`).

### CORS and the frontend origin

In development (no `CORS_ALLOW_ORIGINS` set and `ENVIRONMENT` not `production`), the
backend allows the configured frontend origin plus its localhost/127.0.0.1 variants on
ports 5173 and 5174. So `http://127.0.0.1:5174` works without extra configuration.
In production, or when `CORS_ALLOW_ORIGINS` is set, only the exact configured origins
are allowed. CORS is never opened to every origin (`*`).

### Connection and AI errors

The planner shows a different message for each failure type:

- **Connection error** — the browser could not reach the API. Your trip details stay
  in the form. Use Retry; the same details are sent again.
- **AI not configured (503)** — no browser key and no server key. Add a Gemini or Groq
  key in the API settings panel, or set `GEMINI_API_KEY` / `GROQ_API_KEY` on the backend.
- **Provider failure (502)** — the AI provider did not return a valid itinerary.
  Your trip details are unchanged; retry later.
- **Invalid trip (422)** — the form values failed validation. Fix the highlighted fields.

### Backend environment variables

All are optional except that AI and Supabase features need their own values.

| Variable | Purpose |
| --- | --- |
| `FRONTEND_ORIGIN` | Allowed CORS origin. Default `http://localhost:5173`. In non-production development the localhost/127.0.0.1 variants on ports 5173/5174 are also allowed. |
| `CORS_ALLOW_ORIGINS` | Optional comma-separated exact origins. Overrides `FRONTEND_ORIGIN` and disables the development variants. |
| `ENVIRONMENT` | Reported by health, e.g. `production`. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Primary AI provider. Set the model to one your account can use. |
| `GROQ_API_KEY`, `GROQ_MODELS` | Fallback AI provider and comma-separated model order. |
| `AI_TIMEOUT_SECONDS`, `AI_MAX_RETRIES` | Bounded AI timeout (1–120) and retries (0–3). |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Used only for health reporting on the server. |
| `NOMINATIM_BASE_URL`, `NOMINATIM_USER_AGENT` | Geocoding endpoint and identifying contact. |
| `GEOCODE_MIN_INTERVAL_SECONDS` | Server-side Nominatim request spacing (default 1.05). |
| `GEO_TIMEOUT_SECONDS`, `GEO_MAX_RETRIES` | Shared timeout and retry budget for public services. |
| `CACHE_GEOCODE_SECONDS`, `CACHE_WEATHER_SECONDS`, `CACHE_PLACES_SECONDS` | In-memory cache TTLs. |
| `OSRM_BASE_URL`, `OPEN_METEO_BASE_URL`, `OVERPASS_BASE_URL` | Routing, weather, and places endpoints. |
| `WIKIMEDIA_COMMONS_URL`, `CACHE_PHOTOS_SECONDS` | Destination photos endpoint and its cache. No private key is needed for Commons. |
| `BOOKING_HOTELS_URL`, `BOOKING_CARS_URL`, `GOOGLE_FLIGHTS_URL`, `REDBUS_URL`, `IRCTC_URL`, `INDIAN_RAIL_ENQUIRY_URL`, `GOOGLE_MAPS_DIRECTIONS_URL` | External search page URLs. |

### Frontend environment variables

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | FastAPI base URL. |
| `VITE_SUPABASE_URL` | Public Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Public publishable/anon key. Never a service-role key. |

Never put AI keys in the frontend environment. Vite variables are visible to every
browser. A key typed in the API settings panel is different: it stays in that
browser's `localStorage`, is sent as a request header to the planner endpoint,
and is not put in `VITE_*` variables, URLs, saved trips, or backend storage.
Do not use a shared or production server key in a browser panel.

## Supabase setup

1. Create a Supabase project.
2. Apply migrations in order in the SQL editor (or with `supabase db push`):
   - `supabase/migrations/202612090001_initial_schema.sql`
   - `supabase/migrations/202612090002_profile_trigger_and_trip_data.sql`
   - `supabase/migrations/202612090003_rls_hardening.sql`
3. In Auth settings, choose whether email confirmation is required. If required, the UI
   tells the user to confirm before signing in.
4. Put the project URL and publishable/anon key in `frontend/.env`.
5. Sign in and save a trip. Check in the Supabase table editor that only your user can see
   the row.

What the migrations do:

- 001 creates the tables, enables row-level security, and adds owner policies.
- 002 adds `trips.trip_data` (jsonb), the profile trigger, and basic grants.
- 003 re-enables RLS on every table, restricts trip/profile access to the authenticated
  owner, adds `updated_at` maintenance, blocks owner changes with a trigger, checks that
  `trip_data` is an object, and revokes API grants from tables the app does not use.

`trip_data` holds the trip draft, currency, selected coordinates, and the saved itinerary
with user edits. No new column is needed for itineraries.

## API

- `GET /api/health` — operator status; provider names and booleans only, no secrets.
- `GET /api/providers` — public attribution and usage notes for each provider.
- `POST /api/budget/estimate`
- `POST /api/planner/itineraries` (alias: `POST /api/planner/proposals`)
- `POST /api/trips/validate` — validates the browser `trip_data` payload, including the itinerary.
- `GET /api/destinations/search?q=...`
- `GET /api/destinations/reverse?latitude=...&longitude=...`
- `POST /api/routes/drive`
- `GET /api/weather/forecast?latitude=...&longitude=...`
- `GET /api/places/nearby?latitude=...&longitude=...` — places with category, kind, description, address, website, image tag, and OpenStreetMap link when present.
- `GET /api/photos/destination?name=...&region=...` — Wikimedia Commons destination photos; returns a neutral fallback (no image) on provider failure.
- `POST /api/travel/search-links`

## Data sent to external services

| Service | Data sent | Notes |
| --- | --- | --- |
| Gemini / Groq | Origin, destination, dates, travellers, budget, currency, style, interests, focus day | No email, account id, or saved trip id. Server keys stay on the server. Browser keys are sent as `X-Gemini-Api-Key` / `X-Groq-Api-Key` headers to the planner endpoint only, and are not stored. |
| OpenStreetMap Nominatim | Search text, or coordinates for reverse lookup | Cached and rate limited. Attribution shown in the UI. |
| OSRM demo server | Route coordinates | Driving routes only; no traffic or timetable data. |
| Open-Meteo | Coordinates and optional dates | Forecast horizon is about 16 days. |
| OpenStreetMap Overpass | Coordinates and radius | Nearby named places (attractions, museums, restaurants/cafes, hotels, historic sites, parks, beaches). Only fields present in OpenStreetMap tags are shown; TripMate does not invent addresses, ratings, hours, or prices. |
| Wikimedia Commons | Destination name and region text | General destination photos with attribution and source links. No venue photo is implied. |
| Booking.com, Google Flights, redBus, IRCTC, Google Maps | No request is made by TripMate. Opening a link sends the provider its normal request and may include destination, dates, or traveller count in the URL. | Search pages only. TripMate does not complete bookings. |
| Supabase | Trip fields, coordinates, itinerary, and edits, tied to the signed-in user | Protected by row-level security. |

## Provider limits and attribution

- **Nominatim:** public instance allows about one request per second. TripMate serializes
  requests, sets `GEOCODE_MIN_INTERVAL_SECONDS`, caches results, and shows
  "© OpenStreetMap contributors". Review the
  [usage policy](https://operations.osmfoundation.org/policies/nominatim/) before production.
- **Overpass:** shared public endpoint, can be rate limited. Short cache.
- **OSRM:** demo server for light use only, no availability guarantee. Use a hosted or
  self-hosted OSRM for production.
- **Open-Meteo:** fair-use public API. Weather data by Open-Meteo.com (CC BY 4.0).
- **AI providers:** usage limits and paid tiers depend on your account and model.
- **Booking.com / IRCTC / redBus / Google Flights:** no inventory or booking API is
  connected. Do not present their pages as live TripMate offers.

## Checks

```bash
# frontend
cd frontend
npm run build
npm run lint
npm test

# backend
cd backend
pytest
```

Frontend tests use mocked `fetch`. Backend tests use mocked providers and HTTPX transports.
No test needs live credentials or network access.

## Controlled production deployment checklist

- [ ] Set `ENVIRONMENT=production` and an explicit `CORS_ALLOW_ORIGINS` with exact HTTPS origins.
- [ ] Serve the frontend and API over HTTPS. Set `VITE_API_BASE_URL` to the public API URL.
- [ ] Store secrets in the hosting platform's secret manager, never in the repository. Keep
      `.env` files out of images and archives.
- [ ] Use a dedicated Supabase project, apply all three migrations, and confirm RLS is on.
- [ ] Test as two users: user B must not read, update, or delete user A's trip by id.
- [ ] Set a real `NOMINATIM_USER_AGENT` contact address. Review provider terms and request
      higher limits or a contracted provider for production traffic.
- [ ] Set only AI models your account can use. Verify one live itinerary call per provider.
- [ ] Add rate limiting at the reverse proxy for `/api/planner/itineraries` and public lookups.
- [ ] Add error monitoring that records status codes and request ids, not API keys, full
      provider bodies, or trip content.
- [ ] Review retention and access rules for saved trips. Users can delete their own trips.
- [ ] Rotate any key that was ever shared in an archive or chat.

## Current limitations

- Curated destination card images are AI-generated illustrations, not verified photographs of the places.
- Budget estimates are not destination-specific and not live quotes.
- AI output can be wrong, stale, or generic. It is not verified.
- No hotel, flight, bus, train, or rental inventory, pricing, or booking API is connected.
  Train live data is labelled unavailable. Hotel and activity buttons are external searches only.
- Place photos exist only where OpenStreetMap has an image tag; most venues show the neutral fallback.
  Destination photos from Wikimedia Commons are general images, not verified venue photographs.
- Weather is only available within the provider horizon and only from destination coordinates.
- Public map, geocoding, routing, and places services can be slow or unavailable.
- Supabase account flows are implemented in the browser; the backend does not store trips
  itself. A deployment with Supabase unconfigured keeps trips in that browser only.
- No frontend test covers a real Supabase session. Row-level security must be verified in
  the deployed project.
- Live Gemini/Groq generation has not been verified in this workspace because provider
  credentials were not available.

## Security note about the original archive

The archive used to create this workspace contained real-looking provider keys in
`backend/.env`, `backend/.env.example`, and `frontend/.env.example`. Those files were
removed or replaced with blank examples. The keys must be treated as exposed: rotate the
Gemini key, Groq key, and Supabase publishable key before any deployment. Because the local
Git repository has no commits yet, the keys are not in commit history here, but they were
present in the archive itself.
