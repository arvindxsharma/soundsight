# Deploy SoundSight for free (Render)

Three pieces, all on Render's free plan, created at once from [`render.yaml`](render.yaml):

| Piece | Free plan behaviour | What depends on it |
| --- | --- | --- |
| **soundsight-web** (static site) | Never sleeps. Served from a CDN. **This is the link you share.** | Everything a visitor sees. Listening, alerts, settings, history, teach-a-sound, insights and kiosk mode all work here with no server (guest mode). |
| **soundsight-api** (ASP.NET Core in Docker) | Sleeps after 15 minutes without traffic; about a minute to wake. The web app starts waking it as soon as the page opens. | Sign-in, sync across devices, caregiver live alerts, server insights |
| **soundsight-db** (PostgreSQL) | 1 GB. Expires 30 days after creation, deleted 14 days later; no backups. | The API |

## 1. Put the code on GitHub

Create an **empty** repository on github.com (no README, no .gitignore), for example `soundsight`. Then, from
the `soundsight` folder:

```bash
git remote add origin https://github.com/<your-username>/soundsight.git
```

```bash
git push -u origin main
```

## 2. Create the services on Render

1. Sign in at [dashboard.render.com](https://dashboard.render.com) with your GitHub account.
2. **New → Blueprint**, pick the `soundsight` repository, and press **Apply**.
3. Render creates the database, the API and the static site. The API's first Docker build takes several minutes.

## 3. Rebuild the web app once the API exists

The web app needs the API's address at build time. If the static site finished building before the API existed,
its API address is empty. After the API shows **Live**:

- open **soundsight-web → Manual Deploy → Clear build cache & deploy**.

## 4. Check it

- Open `https://<your-api>.onrender.com/health`. It should say `Healthy` (wait up to a minute the first time).
- Open `https://<your-web>.onrender.com`:
  - **Sounds → Show test alert** shows an alert.
  - **Listen → Start listening** in Chrome; allow the microphone; play a smoke-alarm sound from another device.
  - **Account & privacy → I need an account** creates an account.
  - **Caregiver**: make a code in one browser, enter it in another (for example a private window), then press
    **Show test alert** in the first. The second one shows the alert live.

## 5. Before you send the link

- Share the **web** address (`soundsight-web…onrender.com`), not the API address.
- Open the site 1–2 minutes before a live demo if you will sign in: that wakes the API.
- The free database expires 30 days after creation. Render emails you before it is deleted. For a longer demo,
  upgrade only the database, or create a new free one and redeploy.

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| "Could not load your settings" after sign-in | The static site was built without the API address. Do step 3. |
| Sign-in shows "The SoundSight server is not answering" | Open the API `/health` link and wait for `Healthy`; check the API's **Logs** tab on Render. |
| API logs say it cannot connect to the database | Check that `DATABASE_URL` on soundsight-api is linked to soundsight-db (Environment tab). |
| Microphone does not start | It needs HTTPS (Render gives this) and permission in the browser address bar. iPhone Safari stops the mic when the screen locks. |
