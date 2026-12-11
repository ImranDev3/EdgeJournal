# ⚡ One-Click "Sign in with Google" — Owner Setup (one time, ~5 minutes)

Bismillah. This guide is for the **owner** of EdgeJournal (the person who
publishes the site). You do this **once**. After that, you and every visitor
just click **Sign in with Google**, pick an account, and their own
"EdgeJournal Database" Google Sheet auto-creates in their Drive. No
copy-paste, nothing manual for users.

> Until this setup is done, the button honestly shows a setup-needed
> message and the **Manual setup** wizard keeps working. There is no fake
> login.

## Why is this needed at all?

Google only lets a website offer "Sign in with Google" if the website is
registered in Google Cloud with an OAuth **Client ID**. EdgeJournal has no
server, so there is no client secret — a Web Client ID is public by design
(it is visible in every site that uses Google sign-in). Never paste a
Client **Secret** anywhere in this repo.

## Step 1 — Create a Google Cloud project

1. Open <https://console.cloud.google.com/> and sign in with your Google account.
2. At the top, click the project dropdown → **New Project**.
3. Project name: `EdgeJournal` → **Create**.
4. Make sure the new **EdgeJournal** project is selected in the top dropdown.

## Step 2 — Turn on the two APIs

1. Left menu → **APIs & Services** → **Library**.
2. Search **Google Drive API** → open it → **Enable**.
3. Go back to **Library**, search **Google Sheets API** → open it → **Enable**.

## Step 3 — OAuth consent screen (what users see when signing in)

1. Left menu → **APIs & Services** → **OAuth consent screen**
   (newer consoles call this **Google Auth Platform** → **Branding**).
2. User type: **External** → **Create**.
3. App name: `EdgeJournal`
4. User support email: your email.
5. Developer contact email: your email → **Save and Continue**.
6. **Scopes** page → **Add or Remove Scopes** → tick/add these, then
   **Update** → **Save and Continue**:
   - `.../auth/drive.file` (only files this app creates/opens)
   - `.../auth/spreadsheets`
   - `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`
7. **Test users** page: while the app is in "Testing", only test users can
   sign in. Click **Add Users**, add your own Gmail (and anyone who should
   test), → **Save and Continue**.
8. Later, when you want **everyone** to sign in: come back here and click
   **Publish App** → **Confirm**. Because `drive.file` + `spreadsheets`
   are sensitive scopes, Google may ask for app verification (privacy
   policy URL, demo video) before showing the app as verified to the
   public. Test users keep working without verification.

## Step 4 — Create the Web Client ID

1. Left menu → **APIs & Services** → **Credentials**.
2. **+ Create Credentials** → **OAuth client ID**.
3. Application type: **Web application**.
4. Name: `EdgeJournal Web`.
5. Under **Authorized JavaScript origins** → **+ Add URI** → paste exactly:

   ```
   https://imrandev3.github.io
   ```

   (Origin only — no path, no trailing slash. If you also host EdgeJournal
   on another domain, e.g. Netlify, add that origin too, one per line.
   For local testing you may add `http://localhost` — Google sign-in does
   not work from `file://`.)
6. You do **not** need any "Authorized redirect URIs" — leave that empty.
7. Click **Create**. Google shows your **Client ID**
   (it ends with `.apps.googleusercontent.com`). Copy it.
   Ignore the Client Secret — EdgeJournal never uses it.

## Step 5 — Paste the Client ID into EdgeJournal

1. Open `js/google-config.js` in this repo.
2. Paste your Client ID between the quotes:

   ```js
   const GOOGLE_CLIENT_ID = "1234567890-abc123.apps.googleusercontent.com";
   ```

3. Save, commit and push (GitHub Pages redeploys automatically).

## Step 6 — Test it (one click)

1. Open <https://imrandev3.github.io/EdgeJournal/> (hard-refresh once).
2. Click **Sign in with Google** on the Dashboard banner.
3. Pick your Google account → **Allow**.
4. EdgeJournal finds or auto-creates **"EdgeJournal Database"** in your
   Drive, pulls anything already there, and pushes your journal up.
   The header pill shows `Google ✓ <your name>`.
5. Add/edit/delete a trade — within ~1 second it auto-saves to your Sheet.
   Settings → **Open my Google Sheet** shows the rows.
6. **Sign out** (Settings) revokes the token. Your data stays in your Sheet.

## How it works / privacy

- Browser-only: Google Identity Services OAuth token client, no server.
- Scopes are minimum: `drive.file` means EdgeJournal can only see files
  **it** created or you opened with it — not your whole Drive.
- The access token is kept in memory + `sessionStorage` only (gone when
  the tab closes) and is sent only to Google's own APIs.
- Each user gets their own spreadsheet in their own account. Nobody —
  including the site owner — can see another user's journal.
- Note: a Sheet created earlier by the **Manual setup** (Apps Script) may
  not be visible to one-click sign-in because of the `drive.file` limit,
  so one-click may create a fresh "EdgeJournal Database". Your local
  journal is pushed into it on first sign-in, so nothing is lost.
- The manual Apps Script sync stays as a fallback; when you are signed in
  with Google, one-click sync takes precedence.

## Troubleshooting

| Problem | Fix |
|---|---|
| "setup-needed" message | Client ID not pasted yet — do Step 5 and redeploy. |
| `Error 400: origin_mismatch` | The site origin is not in Step 4.5. Add the exact origin (scheme + domain, no path). Wait a few minutes after saving. |
| "Access blocked / app not verified", only owner can sign in | App is in Testing — add the person as a Test user (Step 3.7) or Publish + verify (Step 3.8). |
| Popup closed instantly | Allow popups for the site; try again. |
| Sign-in works, sync error 403 | Drive API or Sheets API not enabled (Step 2), or scopes missing (Step 3.6). |
| Works on GitHub Pages, not from a file | Expected — Google sign-in needs an `https://` (or `http://localhost`) origin, not `file://`. Manual setup works anywhere. |
