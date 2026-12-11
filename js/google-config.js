/* ================================================================
   EdgeJournal — Google one-click sign-in configuration
   ----------------------------------------------------------------
   OWNER (one-time, ~5 minutes): paste your Google OAuth Web
   Client ID between the quotes below. Full step-by-step guide:
   docs/GOOGLE_ONE_CLICK_SETUP.md

   Until a Client ID is pasted here, the "Sign in with Google"
   button honestly shows a setup-needed message — it never fakes
   a login. The manual Apps Script setup keeps working either way.

   A Web Client ID is NOT a secret (it is visible in every web
   app that uses Google sign-in). Never paste a Client SECRET
   here — EdgeJournal has no server and does not need one.
   ================================================================ */
'use strict';

const GOOGLE_CLIENT_ID = "";
