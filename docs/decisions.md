# Design decisions

Short records of the choices that shaped SoundSight, and what each one cost.

## 1. Recognise sound in the browser, not on the server

**Decision:** Run the model in the browser with MediaPipe (WebAssembly). The server never receives audio.
**Why:** Privacy (a microphone that is always on must not upload anything), no server GPU cost, and alerts keep
working when the network drops. **Cost:** The model must be small, and accuracy depends on the user's device.

## 2. Use pretrained YAMNet first, instead of training a model straight away

**Decision:** Use Google's pretrained YAMNet (521 AudioSet sound classes) and group its labels into 8 sounds
(for example, "Smoke detector, smoke alarm", "Fire alarm", "Buzzer" → *Smoke or fire alarm*).
**Why:** It gives a working, testable product in sprint 1. Training my own classifier head (plan, sprint 2) needs
labelled recordings from real rooms, which I have not collected yet. **Next:** Train a 9-class head on YAMNet
embeddings with ESC-50 / FSD50K plus my own recordings, then compare it with this baseline.

## 3. Smoothing: 2 of the last 3 windows

**Decision:** A sound fires only when it passes its threshold in 2 of the last 3 windows (0.48 s apart).
**Why:** It removes most one-off false alarms (a cup hitting a table). **Cost:** About half a second of extra delay.
For a doorbell this is fine; for a smoke alarm it is also fine because alarms repeat.

## 4. High sensitivity by default (80%)

**Decision:** Every sound starts at 80% sensitivity (confidence threshold 0.20). Users can lower it per sound.
**Why:** For people who cannot hear the sound at all, a missed alert costs more than a false one, and the
2-of-3 smoothing and cooldown already remove many one-off false alarms. **Cost:** More false alarms for
low-priority sounds (dog, timer). The "False alarm" button and the Insights page show where to turn
sensitivity down. An earlier version used 0.20 only for the smoke alarm and 0.35–0.50 for the rest.

## 5. "Teach my own sound" uses class scores as the fingerprint

**Decision:** Describe each sample by YAMNet's 521 class scores, average the samples into a prototype, and match
with cosine similarity. **Why:** The MediaPipe web package exposes a classifier but not an embedder, and the
class-score vector is enough to tell apart distinct sounds (a chime vs a buzzer). It is few-shot learning with
no training step. Only numbers are stored, never audio. **Limit:** Two sounds that YAMNet hears the same way
(two similar chimes) will be hard to separate. A real embedding would do better.

## 6. Local-first: guests use the app with no account

**Decision:** The same `Store` interface has two implementations: `LocalStore` (localStorage) and `ApiStore`.
**Why:** Frank should not need an account to get alerts. Signing in adds sync, history on several devices and
caregiver links.

## 7. ASP.NET Core Identity bearer tokens instead of hand-written JWT

**Decision:** Use the built-in Identity API endpoints (`/api/auth/register`, `/api/auth/login`).
**Why:** Less custom security code means fewer security bugs. **Extra:** Tokens are valid until they expire, so a
custom authorization requirement checks that the account still exists; deleting an account removes access at once
(found by a failing test).

## 8. Insights in SQL

**Decision:** On PostgreSQL the insights endpoint uses parameterised SQL and a SQL function `sound_stats(user, since)`
with `percentile_cont` for the median latency, and groups by day and hour in the user's time zone.
**Why:** The database is the right place for aggregates, and the queries show real database design. A LINQ fallback
keeps the integration tests (SQLite) simple.

## 9. Caregiver consent model

**Decision:** Only the person who owns the alerts can create a link (an 8-character, single-use code with no
look-alike characters such as 0/O). Either side can end the link. Alerts are addressed to user ids at send time,
so a revoked link stops alerts immediately, with no stale SignalR groups.

## 10. Accessibility rules treated as features

- Icon + text + colour on every alert; colour is never the only signal.
- The alert pulse is 0.5 Hz (WCAG 2.3.1 allows at most 3 flashes per second) and is turned off with
  `prefers-reduced-motion`.
- All alerts and "not listening" warnings go to an `aria-live` region, so a braille display gets them too.
- 44 px touch targets, a visible 4 px focus ring, works at 200% zoom, light and dark themes.
- A red "Not listening" banner appears if the microphone stops, permission is lost or the tab is suspended.
  A silent failure is the worst outcome for this kind of tool.

## 11. Free hosting: static web app + sleeping API

**Decision:** Host the web app as a static site (never sleeps) and the API as a separate free service that
sleeps when idle. **Why:** The link sent to an interviewer must open instantly. Because recognition runs in the
browser, the whole core product works without the API; only sign-in, sync and caregiver alerts need it.
The page wakes the API in the background as soon as it opens, requests wait for it, the caregiver channel
retries until it is back, and sign-in keys are stored in PostgreSQL so a restart does not sign anyone out.
**Cost:** The first sign-in after a quiet period can take up to a minute; the free database expires after 30 days.
CORS allows any origin when none is configured, which is safe because authentication is a bearer token in a
header, never a cookie.
