# Testing and findings

## Automated tests

| Area | Tool | What is covered |
| --- | --- | --- |
| Alert engine | Vitest (14 tests) | Smoothing (2 of 3), cooldown, disabled sounds, priority order, quiet hours (including across midnight), prototype maths |
| API | xUnit + WebApplicationFactory (16 tests) | Auth required, profile save/validate, users cannot touch each other's data, events, false alarms, insights, custom sounds, account deletion, caregiver invite → live SignalR alert → revoke |
| Migrations | GitHub Actions | Applies all EF Core migrations to a real PostgreSQL 17 service |

Run them: `cd web && npm test` and `cd api && dotnet test`.

## Model checks with synthetic audio

The classifier was run inside the browser on generated test signals (1 second each, 16 kHz):

| Signal | Top YAMNet labels | SoundSight sound | Result |
| --- | --- | --- | --- |
| 3.1 kHz tone, on/off pattern (like a smoke alarm) | Smoke detector, smoke alarm 80% · Alarm 67% · Buzzer 50% | Smoke or fire alarm | ✅ correct |
| 1 kHz short beeps (like a microwave) | Dial tone 67% · Busy signal 59% · **Telephone 59%** | Phone ringing | ⚠️ **wrong sound** |
| Synthetic two-note chime | Synthesizer 33% · Sine wave 26% · Music 26% | none | ⚠️ missed (synthetic chime is not a real doorbell) |
| Silence | Silence 80% | none | ✅ no alert |

### Finding 1: appliance beeps are confused with the phone

Plain beeps score high on YAMNet's "Telephone" label, so a microwave could show "Phone ringing".
**Options:** (a) remove the general "Telephone" label from the phone group and keep only "Telephone bell ringing"
and "Ringtone"; (b) the trained classifier head from sprint 2, with real microwave recordings as negatives;
(c) users teach their own phone ringtone. To test with real recordings before changing it.

### Finding 2: synthetic sounds are not a fair test

The generated chime was heard as music. Real doorbell recordings (and the user's own doorbell through
"Teach a sound") are needed. This is why the plan includes recording 20–50 real samples per class.

## Not yet done (honest list)

- Measured accuracy (precision/recall per class) on held-out real recordings.
- False alarms per hour on 2+ hours of real background audio (TV, talk, cooking).
- Playwright end-to-end test with a fake microphone, and axe-core accessibility checks in CI.
- A manual VoiceOver pass and usability sessions with 3 to 5 people (notes go in `docs/user-testing/`).
