# FitTrack accounts & sync — setup

Every user signs in with an email + password. Their food log, meals,
measurements, workouts, program and gym sync to their account automatically,
so signing in on any device restores everything. The app stays offline-first
— IndexedDB is the instant local store; syncing happens in the background
whenever the device is online. Photos stay on-device for now.

There is nothing for users to configure. The one-time setup below is for
**whoever deploys the app** (the owner).

## 1. Create the (free) Supabase project — once

1. <https://supabase.com> → **Start your project** → sign up.
2. **New project** → name it `fittrack`, strong database password, region
   near you.

## 2. Create / upgrade the database — once, and again after schema changes

1. **SQL Editor → New query**, paste the whole of `supabase-schema.sql`, **Run**.
   You should see "Success. No rows returned".
2. It is safe to re-run. On a project that already has the v1 single-user
   table it upgrades in place: existing rows are handed to the first account
   ever created (the owner) and row-level security is switched on so every
   user only ever sees their own rows.

## 3. Auth settings — once

**Authentication → Providers → Email**: leave **Enable Email provider** on.
For an invite-only app with no email templates yet, turn **Confirm email**
*off* so people can sign in immediately after creating an account. (If you
leave it on, the app shows "check your email to confirm", which also works.)

## 4. Point the app at the project — once per deployment

**Project Settings (gear) → API Keys**: copy the **Project URL**
(`https://xxxx.supabase.co`) and the **Publishable key**
(`sb_publishable_…`; older projects show an "anon public" `eyJ…` key —
either works). Put both in [`app/config.js`](app/config.js):

```js
export const CONFIG = {
  supabaseUrl: 'https://xxxx.supabase.co',
  supabaseKey: 'sb_publishable_…',
};
```

This key is designed to be public: data is protected by each user's sign-in
and row-level security, not by hiding the key. Deploy as usual (bump the
service-worker `CACHE` version — CLAUDE.md §6).

## 5. Users

- **First launch on any device** shows the sign-in screen. New people tap
  *Create an account*; existing users sign in and their data is restored
  before anything else appears.
- **Devices upgraded from v1** (which stored sync credentials in Settings)
  migrate silently: the stored session is reused, the credentials are removed
  from Settings, and the account keeps working — no re-login.
- **Settings → Account** shows who is signed in, *Sync now*, and *Sign out of
  this device* (which removes the local copy; the account keeps everything).
- **Erase all data** (Settings) clears this device only and returns to the
  sign-in screen. The cloud copy is untouched; signing in restores it.

## 6. The AI coach — one Edge Function + one secret (v3 stage 4)

The coach talks to Claude through a tiny server function so users never handle
an API key. Two things to do once, in the Supabase dashboard:

1. **Deploy the function.** Either
   - **CLI:** `supabase functions deploy coach --no-verify-jwt` from the repo
     root (the code is in `supabase/functions/coach/index.ts`), or
   - **Dashboard:** Edge Functions → *Deploy a new function* → *Via editor* →
     name it `coach`, paste the contents of `supabase/functions/coach/index.ts`,
     deploy. Then open the function's settings and turn **Verify JWT** *off* —
     the function verifies the user's session itself and needs to answer CORS
     preflight requests (which carry no token).
2. **Store the Anthropic key as a secret:** Edge Functions → *Manage secrets* →
   add `ANTHROPIC_API_KEY` = your `sk-ant-…` key. Optional:
   `COACH_DAILY_LIMIT` (default 60 requests per user per day).
3. Re-run `supabase-schema.sql` (SQL Editor) — it now also creates the
   `ai_usage` table the function uses for the quota. Safe to re-run.

Users need to be **signed in** to use the coach (that is how the function knows
who is asking and meters usage). A device in offline-only mode can still use
the coach with its own key from ⚙️ Settings, exactly like the old Ask box.

## 7. Invites, onboarding & plan sharing (v3 stage 5)

Re-run `supabase-schema.sql` once more (SQL Editor). It adds:

- **`invites`** + a database trigger that makes sign-up **invite-only**: every
  new account must carry a valid, unused code. You create codes in the app —
  ⚙️ Settings → Account → **Invite someone** — and share the QR or link
  (`…/index.html?invite=CODE`). The invitee opens it, creates their account,
  and goes straight into the setup questions; the coach then builds *their*
  plan for *their* kit and goals. **Note:** once this runs, no one can sign up
  without a code, including your own test accounts. The very first account on
  a project (you) is exempt.
- **`plan_shares`** for sharing a workout plan by email: Train → plan library
  → ⇪ on a plan → their FitTrack email. They see it on their next launch and
  import a copy into their library (their logs, targets and meals stay their
  own); kit they don't have is flagged and can be swapped in one tap.

## 8. Progress photos in the cloud (v3 stage 7)

Re-run `supabase-schema.sql` once more: it creates the private Storage bucket
`photos` with a policy so each user can only touch `photos/{their-uid}/…`.
From then on photos sync too — the metadata through `records`, the image
through Storage — and a device you sign in on fetches them (a "syncing…" tile
shows until the image arrives). Settings → Account also shows **coach usage
this month** (requests, tokens, approximate cost) from `ai_usage`.

## 9. Train together (2026-12-01) — run once

1. Open Supabase → **SQL Editor** → **New query**.
2. In `supabase-schema.sql`, find the block headed **TRAIN TOGETHER** (near the
   end). Copy from that heading to the end of the file, paste it, press **Run**.
   It is safe to run again.
3. That's it. In the app: Train → **Train together** → *Add a training partner*
   (their exact FitTrack sign-in email). They accept on their Home or Train
   screen; after that you can invite each other to the day's workout.

What it creates: a `partners` table (requests and who accepted) and a
`together` table (one row per invite, holding the workout and, once each
person finishes, a short summary of their own sets). The database itself
stamps who sent each row, only lets you invite someone who accepted you, and
only lets each person write their own side. There is no way to search or list
other users. A partnership is tied to the *account* that accepted it, not to
the email address.

**Strongly recommended with Train together:** Supabase → Authentication →
Sign In / Providers → Email → turn on **Confirm email** and **Secure email
change**. Without them anyone can sign up (or switch their account) to an
address they don't own and receive partner requests sent to that address.

## Notes

- **Conflicts:** last write wins per record. Deletes obey the same rule.
- **Backups:** the ⚙️ backup file never contains sessions, keys or
  credentials.
- **Reset one user's cloud data:** `delete from records where user_id = '<uuid>';`
  (Authentication → Users shows the uuid). Then *Erase all data* on their
  devices.
- The old "Link another device" QR flow is gone — signing in *is* the link.
