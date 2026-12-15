# SoundSight

**See the sounds that matter.** SoundSight listens through a phone, tablet or laptop microphone, recognises
important sounds (smoke alarm, doorbell, knock, phone, whistle, timer, baby, dog) and shows them as clear visual
alerts, with vibration on Android phones. The sound model runs **inside the browser**, so audio never leaves the device.

**Live demo: [soundsight-web.onrender.com](https://soundsight-web.onrender.com/)** (open in Chrome, allow the
microphone, or press **Sounds → Show test alert**). No account needed. Signing in can take up to a minute the
first time, because the free server wakes up.

> ⚠️ **Safety:** SoundSight is an assistive prototype. It can miss sounds. It is **not** a certified safety device
> and must never replace a real smoke alarm, a visual (strobe) smoke alarm or a bed shaker.

## The problem

Frank is 78 and lives alone. He cannot hear his doorbell or the kettle, and he worries about the smoke alarm at
night. Priya works alone at a front desk and misses the phone and people knocking. Jordan referees youth games and
misses other officials' whistles. Commercial "sound alert" products exist, but they are fixed to a few sounds, cannot
learn the sounds in *your* home, and often send audio to the cloud.

SoundSight is a general, configurable version of the idea behind CanAssist's audio-to-visual system for a Deaf
hockey referee: one tool, tuned to one person's sounds and places.

## What it does

| Feature | Notes |
| --- | --- |
| **Live listening** | Microphone → AudioWorklet → YAMNet (521 sound classes) every 0.48 s, all in the browser |
| **Clear alerts** | Full-screen card with icon + text + colour; slow pulse (no flashing); urgent alerts stay until tapped |
| **Priorities** | Low / normal / urgent; each has its own vibration pattern |
| **Per-sound settings** | On/off, sensitivity, how long it shows, wait before repeating, colour |
| **Profiles** | Home, Workplace and Sports, each with its own rules and quiet hours |
| **Never fails silently** | A red "Not listening" banner if the mic stops, permission is lost or the tab is suspended |
| **History** | Time, sound, confidence, seen or not; mark false alarms; delete one or all |
| **Teach a sound** | Record 3–10 samples of *your* doorbell; few-shot matching with cosine similarity |
| **Caregiver link** | A family member or job coach gets your alerts live (SignalR), only after you give them a one-time code |
| **Insights** | Alerts per day, busiest hours, false-alarm rate and median time-to-alert per sound (SQL on the server) |
| **Kiosk mode** | Full screen and keeps the screen on, for a wall tablet in the kitchen or at reception |
| **Guest mode** | Works with no account (saved on the device); sign in to sync and link a caregiver |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser on the user's device (no audio leaves it)"]
    Mic[Microphone<br/>AudioWorklet] --> Model[YAMNet<br/>MediaPipe WASM]
    Model --> Engine[Alert engine<br/>smoothing, cooldown, rules]
    Engine --> Alert[Alert screen<br/>icon, text, colour, vibration]
  end
  Engine -- "event metadata only" --> API
  subgraph Cloud["Server (local now, AWS planned)"]
    API[ASP.NET Core API<br/>Identity, SignalR] --> DB[(PostgreSQL)]
  end
  API -- "live alert (SignalR)" --> Care[Caregiver's device]
```

| Layer | Technology |
| --- | --- |
| Web | React 19, TypeScript, Vite, Web Audio API (AudioWorklet), MediaPipe Tasks Audio (YAMNet) |
| API | C# / ASP.NET Core (.NET 11), minimal APIs, ASP.NET Core Identity, SignalR |
| Database | PostgreSQL 17, EF Core migrations, SQL function with `percentile_cont` for insights |
| Tests | Vitest (alert engine), xUnit + WebApplicationFactory (API, including a live SignalR test) |
| CI | GitHub Actions: type check, tests, build, migrations on a real PostgreSQL, Docker image |
| Hosting (free) | Render: static site (web, never sleeps) + Docker web service (API) + PostgreSQL, from [`render.yaml`](render.yaml); see [DEPLOY.md](DEPLOY.md) |
| Hosting (AWS plan) | S3 + CloudFront (web), App Runner (API), RDS (PostgreSQL); see [`infra/aws.md`](infra/aws.md) |

## Run it locally (macOS)

You need Node 20+, the .NET 11 SDK and PostgreSQL 17 (or Docker).

```bash
brew install node dotnet postgresql@17
```

Create the database (this repo's config expects PostgreSQL on port **5433**):

```bash
psql -p 5433 -d postgres -c "CREATE ROLE soundsight LOGIN PASSWORD 'soundsight_dev';" -c "CREATE DATABASE soundsight OWNER soundsight;"
```

Or, with Docker, start the database and API together: `docker compose -f infra/docker-compose.yml up --build`.

Start the API (it applies the migrations on start):

```bash
cd api && dotnet run --project SoundSight.Api
```

Start the web app in a second terminal, then open http://localhost:5173 in Chrome:

```bash
cd web && npm install && npm run dev
```

The first `npm run dev` downloads the YAMNet model (4 MB) into `web/public/models/`. To try alerts without
making a sound, open **Sounds** and press **Show test alert**.

Run the tests:

```bash
cd web && npm test
```

```bash
cd api && dotnet test
```

## Privacy by design

- Sound recognition runs in the browser. Raw audio is never uploaded or stored; **there is no audio column in the database**.
- The server keeps only what the user sees in History: sound name, time, confidence, latency, acknowledged, false alarm.
- "Teach a sound" stores 521 numbers per sound (a fingerprint), never the recording.
- Users can delete one event, all history, or their account (cascades to everything). Deleted accounts lose access at once.
- Caregiver links need the owner's explicit, single-use code and can be revoked by either side.
- History older than 90 days is deleted automatically (`Retention:Days`).

## Accessibility (target: WCAG 2.2 AA)

- Every alert uses icon + text + colour; colour never carries meaning alone.
- No flashing: the alert pulse is 0.5 Hz and switches off with "reduce motion".
- Alerts and warnings are announced through an `aria-live` region (screen readers and braille displays).
- Full keyboard use, visible focus, 44 px touch targets, works at 200% zoom, light and dark themes.
- Plain language aimed at about a grade 6 reading level.

## Results so far

See [`docs/testing.md`](docs/testing.md). In a synthetic test the model recognised a smoke-alarm tone at 80%
confidence. The same test found a real weakness: microwave-style beeps score high on "Telephone", so they can be
shown as "Phone ringing". This and the next fixes are written up there.

## Project documents

- [Personas and user stories](docs/personas-and-stories.md) with acceptance criteria and status
- [Design decisions](docs/decisions.md): what was chosen, why, and what it cost
- [Sprint log](docs/sprints/README.md)
- [Testing and findings](docs/testing.md)
- [Free deployment on Render](DEPLOY.md)
- [AWS deployment plan](infra/aws.md)

## What I would do next

1. Record real sounds in real rooms and train a 9-class head on YAMNet embeddings; report precision/recall per class
   and false alarms per hour.
2. Fix the beep/phone confusion found in testing.
3. User testing with 3–5 Deaf and hard-of-hearing people; record what changed.
4. Playwright end-to-end test with a fake microphone and axe-core accessibility checks in CI.
5. Move hosting to AWS (S3 + CloudFront, App Runner, RDS) to match CanAssist's cloud.
6. A small SwiftUI companion app that receives caregiver alerts, and an ESP32 vibration wristband over Web Bluetooth.

## Repository layout

```
soundsight/
  web/        React + TypeScript app (audio worklet, model, alert engine, UI)
  api/        ASP.NET Core API, EF Core migrations, xUnit tests
  infra/      Dockerfile, docker-compose, AWS notes
  docs/       personas, user stories, decisions, sprints, testing
  .github/    CI workflow
```
