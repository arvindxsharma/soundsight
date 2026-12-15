# Personas and user stories

The personas are fictional. They should be replaced with notes from real conversations with Deaf and
hard-of-hearing people (for example through the UVic Centre for Accessible Learning, the Island Deaf and
Hard of Hearing Centre, or CanAssist).

## Personas

| Persona | Situation | Sounds that matter | Main device |
| --- | --- | --- | --- |
| **Jordan**, Deaf sports official | Referees youth games; misses whistles from other officials | Whistle, buzzer, horn | Phone in pocket |
| **Priya**, hard-of-hearing receptionist | Works alone at a front desk | Phone ringing, knock, fire alarm, microwave beep | Laptop or wall tablet |
| **Frank**, 78, hearing loss, lives alone | Misses the doorbell and the kettle | Doorbell, smoke alarm, timer, phone | Kitchen tablet in kiosk mode |
| **Dana**, job coach or family caregiver | Sets the tool up for others; wants to know it works | All of the above | Own phone (settings, history, remote alerts) |

## User stories

Status: ✅ done and tested · 🟡 done, needs testing with real users · ⬜ not started

### MVP

1. ✅ **As Priya, I want a large, high-contrast alert when the desk phone rings, so I can answer it without staring at it.**
   - Alert shows within 1.5 seconds of the ring starting (target; latency is logged per event).
   - Alert shows an icon, a text label and a colour; colour is never the only signal.
2. ✅ **As Frank, I want the smoke alarm to show a stronger alert than the doorbell, so I know which one is urgent.**
   - Each sound has a priority: low, normal or critical.
   - Critical alerts stay on screen until I tap “Got it”. *(Vitest: `puts critical alerts first`)*
3. 🟡 **As Jordan, I want my phone to vibrate when a whistle blows, so I do not miss a stop in play.**
   - Phone vibrates with a different pattern per priority (Android Chrome; iPhone Safari has no vibration API).
   - The ESP32 wristband from the plan is not built (no hardware available).
4. ✅ **As Priya, I want to turn off sounds I do not care about, so I do not get false alarms at work.**
   - Each sound can be switched on or off and has its own sensitivity slider. *(Vitest: `never fires a disabled sound`)*
5. ✅ **As Frank, I want to see what happened while I was out of the room, so I know if someone came to the door.**
   - History lists sound, time, confidence and whether it was acknowledged. *(xUnit: `Records_acknowledges_and_deletes...`)*
6. ✅ **As Dana, I want alerts from Frank's tablet to also appear on my phone, so I can check on him.**
   - A linked viewer receives alerts in real time only after Frank gives a one-time code.
   - Frank can remove the link at any time; alerts stop at once. *(xUnit: `Linked_viewer_gets_alerts_in_real_time_until_the_link_is_revoked`)*
7. ✅ **As any user, I want my audio to stay on my device, so my private conversations are never recorded.**
   - No raw audio is sent to the server or stored. There is no audio column in the database.
   - The Account & privacy page explains this in plain language.

### Version 2

8. ✅ **As Frank, I want to teach the app my own doorbell, so it recognises the exact chime in my home.** (3 to 10 samples, prototype + cosine similarity)
9. ✅ **As Dana, I want a summary of alerts and false alarms, so I can adjust the settings.** (Insights page; SQL on the server)
10. ✅ **As Priya, I want quiet hours for low-priority sounds, so I am not distracted during meetings.** *(Vitest: `mutes only low-priority sounds during quiet hours`, `handles a range that crosses midnight`)*
