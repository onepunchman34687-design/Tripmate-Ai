# TripMate AI

TripMate AI turns a travel brief into a day-by-day plan, a rough budget, nearby places, and external booking links.

Stack:

- Frontend: React, TypeScript, Vite, Leaflet.
- Backend: FastAPI, Pydantic, httpx, LangGraph, LangChain, Jinja2.
- AI: Groq LLM, with optional Google Cloud Vertex AI.
- Flight data: AviationStack (schedule and status only).
- Travel research: Tavily.
- Storage: PostgreSQL for trips and planner checkpoints. The browser keeps a local copy too.

## Features

- Natural-language style trip form with validation, destinations search, route map, weather, and nearby places.
- Groq itinerary generation with a structured schema, day-by-day regeneration, and a deterministic budget estimate.
- Explore portal with curated places, state filter, preference filter, a state trip flow, and nearby OpenStreetMap hotels.
- Booking links to Booking.com, Google Flights, redBus, IRCTC, and Google Maps. TripMate does not sell travel or check prices.
- Saved trips in PostgreSQL when `DATABASE_URL` is set. Without it, trips stay on the device.
- API settings panel for an optional browser Groq key.

## Setup

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt
cp .env.example .env
```

Set these values in `backend/.env`:

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | Groq itinerary generation. Used when Vertex AI is not configured. |
| `GROQ_MODELS` | Comma-separated Groq model IDs. |
| `GOOGLE_CLOUD_PROJECT` | Optional Google Cloud project for Vertex AI. |
| `VERTEX_AI_LOCATION` | Vertex AI region, default `us-central1`. |
| `VERTEX_AI_MODEL` | Vertex AI model, default `gemini-2.0-flash-001`. |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Optional service account JSON. Or set `GOOGLE_APPLICATION_CREDENTIALS`. |
| `AVIATIONSTACK_API_KEY` | Flight schedule and status lookup. |
| `TAVILY_API_KEY` | Travel and hotel research. |
| `DATABASE_URL` | PostgreSQL connection URL, for example `postgresql://postgres:postgres@localhost:5432/tripmate`. |

The tables `trips` and `planner_checkpoints` are created on the first database request. No migration tool is needed.

Run the API:

```bash
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL=http://127.0.0.1:8000` in `frontend/.env` if the API uses another address.

## API endpoints

- `GET /api/health` — configuration status without secret values.
- `POST /api/planner/itineraries` — Groq itinerary. Optional `X-Groq-Api-Key` header.
- `POST /api/planner/proposals` — alias of the itinerary endpoint.
- `GET /api/flights/search?departure_iata=DEL&arrival_iata=GOI` — AviationStack schedules.
- `GET /api/research/travel?query=hotels%20in%20Goa` — Tavily travel research.
- `GET /api/trips`, `POST /api/trips`, `DELETE /api/trips/{id}` — PostgreSQL trip storage.
- `POST /api/planner/checkpoints`, `GET /api/planner/checkpoints/{thread_id}` — PostgreSQL planner state.
- `POST /api/trips/validate` — saved trip payload validation.
- `POST /api/budget/estimate` — rough planning estimate.
- `GET /api/destinations/search`, `GET /api/destinations/reverse` — OpenStreetMap Nominatim.
- `POST /api/routes/drive` — OSRM route.
- `GET /api/weather/forecast` — Open-Meteo forecast.
- `GET /api/places/nearby` — OpenStreetMap Overpass.
- `GET /api/photos/destination` — Wikimedia Commons photos.
- `POST /api/travel/search-links` — external booking and travel links.

## Keys and privacy

- Only three external API keys are used: Groq, AviationStack, and Tavily.
- A Groq key typed in the browser stays in localStorage and is sent only with a plan request as `X-Groq-Api-Key`. The server does not save it.
- Browser keys win over server keys for that request.
- Health and provider responses never include key values.
- No user accounts. Trips in PostgreSQL are shared by everyone who can reach the API, so use it on a private or local deployment.

## Honest limits

- AI itineraries are suggestions, not verified facts.
- Budget amounts are rough estimates from fixed planning baselines.
- AviationStack returns schedules and status, not fares.
- Tavily returns web research, not checked hotel prices.
- TripMate has not checked hotel, flight, train, or bus prices or availability.
- Curated place images and state trip images are illustrative picsum photos.
- PostgreSQL is optional. Without it, saved trips stay in the browser.

## Tests

```bash
cd frontend && npx vitest run
cd backend && .venv/Scripts/python.exe -m pytest -q
cd frontend && npm run build && npm run lint
```
