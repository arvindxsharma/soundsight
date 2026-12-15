# Sprint log

Each sprint ends with a short review: what was done, what was not, and what I learned.

## Sprint 0 + 1: requirements, skeleton, "hear and recognise" — done

**Done**
- Personas and 10 user stories with acceptance criteria (`docs/personas-and-stories.md`).
- Repo with React + TypeScript web app, ASP.NET Core API, PostgreSQL, CI workflow.
- Microphone capture with an AudioWorklet; pretrained YAMNet running in the browser.
- Alert engine with smoothing, cooldown, priorities and quiet hours, with unit tests.

**Learned**
- The browser's voice processing (echo cancellation, noise suppression) is tuned for speech and can remove alarm
  tones, so it is switched off.
- A synthetic test found a real problem: appliance beeps look like a phone to the model (see `docs/testing.md`).

## Sprint 3 + 4: alerts, settings, backend, history — done

**Done**
- Accessible full-screen alerts, per-sound settings, Home / Workplace / Sports profiles.
- EF Core schema and migrations, Identity sign-in, history and insights API, SQL function for statistics.
- 16 API integration tests.

**Learned**
- A test for "delete my account" failed because bearer tokens stay valid after the account is gone. Fixed with an
  authorization requirement that checks the account still exists.

## Sprint 5: version 2 features — done

- Caregiver links with single-use codes and live SignalR alerts (tested end to end).
- Kiosk mode (full screen + screen wake lock) for a wall tablet.
- Teach my own sound (few-shot prototypes).
- Insights page.

## Sprint 2 (moved later): own model — not started

Moved after the product work so that there is a working baseline to compare against. Needs real recordings.

## Sprint 6: hardware and polish — partly

- ESP32 wristband: not built (no hardware). Phone vibration is used instead.
- User testing with 3 to 5 people: not done yet.
- Native companion (SwiftUI) to cover the Swift / iOS part of the job posting: planned.
