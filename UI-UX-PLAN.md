# FitTrack — UI/UX Enhancement Plan

> ## 📌 Latest (2026-12-03, `fittrack-v71`)
>
> Shipped today, all reviewed and live: Home as a summary + Food as a diary; meal plans
> (several, follow one or none, coach-made, shared); the coach individualises from a
> fact-checked research report (`reports/Individualising strength coaching.md`, untracked);
> setup asks training background + a yearly health check; the pace / stall / lighter-week
> rules run in the app (`INSIGHT_RULES`) and the July notes match them. The owner is testing.
> **Next ideas, not started:** owner feedback from testing; INSIGHT texts still carry a few owner-
> specific words (biltong, 3 L water); kv `mealPlans` is one synced list (a simultaneous edit on two
> devices can lose a plan's name; its meals come back as "Recovered meal plan").
>
> ## 📌 Current status (2026-11-30, evening)
>
> **The app is being REBUILT screen by screen from an approved design**, not
> patched. The owner rejected the earlier approach of adding to old screens
> ("bolted onto the old codebase", "cluttered", "plans and workouts are weird").
> Design first, approval, then build; each batch is checked by independent
> review agents before it is deployed.
>
> **The design**: a private artifact, "FitTrack redesign proposal"
> (https://claude.ai/artifact/LADtMwGvoP64P4bcYyVhME), six phone screens:
> Train, a simple plan, a plan with several days, recording a workout, Home,
> Add food. Rules it sets: ONE main button per screen; plain rows instead of
> boxed cards; quiet outline buttons for everything secondary; sentence-case
> titles; a PLAN is the main object (a multi-day plan holds days, a simple
> plan holds its exercises directly, no "add a workout" step).
>
> **Rebuild progress**
> 1. [x] Train + plans + History (SW cache `fittrack-v33`): `renderTrainStart`
>    (hero, plans, three quiet buttons), `openPlan` → `#view-planview` (days) or
>    `#view-dayedit` (exercises), exercise sheet (edit / move / remove), ⋯ menu
>    (`planMenu`), "Start an empty workout" (`startEmptySession`, planId
>    `'free'`), browsable stay-open picker, `#view-history` by month. Bottom
>    menu is now Home · Food · Train · Coach; My gym and Exercise library are
>    in the account menu. New CSS lives in the "REBUILT SCREENS" block
>    (`.scr`, `.hero2`, `.rowlist/.rowitem`, `.btn-quiet`, `.scrbar`).
> 2. [x] Workout recorder (`app/session.js`, state in `SES`): one exercise
>    open at a time, two large fields, ± 2.5 kg, one "Set N done" button (Enter
>    does the same), rest bar at the bottom that counts up once over, "Start N s"
>    clock for timed intervals; Finish asks about sets not done and drops them;
>    past workouts open as done sets and Back asks to save changes.
> 3. [x] Home (`app/today.js`): calories left + bar + macro line, ONE "Add
>    food" button, plain rows (next planned meal, next workout, weight, eaten
>    today, water), coach insight. Ring, macro bars, "How it works" and the
>    week card are gone from Home.
> 4. [x] Food (`app/food.js`): one box that searches AND is the "Check macros"
>    text; tabs Foods / Meal plan / My foods; "You often have at <meal>"; "+"
>    puts a food in a tray, pinned bar "Add to <meal>" logs them all for the
>    day being viewed.
> 5. [x] Sheets, from the approved design (canvas row 2, boards 7–10), finished 2026-12-01 (`fittrack-v51`):
>    whole meal (`logMealModal`), meal + recipe (`foodSetSheet`: list / find / amount panes, counts for
>    eggs), activity, plan exercise sheet + ⋯ menu, recorder options + picker, photos, share/invite.
>    `sheetDismiss()` asks before closing a sheet marked `data-dirty`; `modal.onDismiss` runs on any close. Was: DONE: amount
>    sheet (`logFoodModal`), change an eaten food (`editLogModal`), weigh-in
>    (`addMeasureModal`), new food (`addFoodModal`); helpers `shHead/shAmount/
>    shMeals/shResult` in `app/food.js`, CSS block "SHEETS". STILL OLD: log a
>    whole meal (`logMealModal`), build a meal (`buildMealModal`), recipe,
>    activity, Settings, the logger's option/picker sheets: move them onto the
>    same helpers.
> 6. [x] Coach (boards 11–12): title + ⋯ (New chat / Past chats), "This week"
>    rows, "Worth knowing" notes with Ask, week folds to one line once chatting,
>    "Sign in" row + hidden chat box when the coach can't answer, suggested
>    changes as "No thanks / Make the change"; Home's coach card is one row.
> 7. [x] First-time setup (canvas row 3, boards 13–19): six steps in plain words,
>    big buttons (`.obopt`, `.obseg`), selected = outline + tick, menu and header
>    hidden (`body.ob-mode`), kit as ticks with starter weights marked
>    `EQUIP.unsized` (My gym should ask for the real weights: not built yet),
>    rarely used questions under "More", targets screen with one plan button.
> 8d. [x] Coaching notes (canvas row 8, `fittrack-v52`): `renderPlan` in app/plan.js: notes as rows, offline search
>    (`noteFind`), one note per page with Next + "Ask the coach about this" (prefills the Coach box). `notesMine()`
>    decides owner vs someone else (`PROFILE.notesMine`, set false for new people / setup put off); others see only
>    the general notes with their own numbers (`notePersonal`). Old own-key ask box removed.
> 8c. [x] Exercise library (canvas row 7): `renderLibrary`/`renderLibDetail`, Add to a plan. Steps for the 87 that had none are in `EX_CUES` (app/exercises.js, seed v3).
> 8b. [x] My gym (canvas row 6): `renderGym`/`renderGymEdit`, exact station names, tighter `hasEquip`.
> 8a. [x] Weight (canvas row 5): `renderBody` rebuilt, chart redrawn to the design.
> 8. [x] Settings (canvas row 4): full screen `#view-settings` (You / Account / App / Your data,
>    saves on change), `#view-targets` with one Save, type-ERASE dialog, coach usage in rand.
>    [ ] Still old: Weight, My gym, library, Coaching notes. Was: Settings as a full screen of plain rows (Targets / Account / Appearance /
>    Backup, save on change; drop "Mon/Wed/Fri" wording); Weight (one number +
>    chart + "Weigh in", history rows); My gym (44 px targets, sentence-case
>    title); library (search first, filters behind one button, first 30 + more);
>    Coaching notes (title matches the menu; hide owner-only text for others).
> Smaller items from the 2026-12-01 UX review: DONE 2026-12-01 (`fittrack-v53`), see session log. Were: Food list A–Z within
> groups + a first-run "common foods" block; merge the two olive oils; one
> "New…" button near the top of Food instead of three at the bottom; Meal plan
> tab opens at today; Home eaten list grouped by meal with subtotals; a
> week-at-a-glance row on Home; recorder: move "Remove this set" away from
> "Set done", keep only target + last time above the fields, no "est. 1RM" /
> "AMRAP" jargon, one label each for Finish/Save; contrast of the amber kit
> warning and History's volt number in light theme.
>
> **Train together rebuilt** (branch `feat/together2`, `fittrack-v61`, not merged yet): partners by
> exact email (request → accept), invite a partner to the workout Train shows, each logs their own,
> "Day B, with Sam" once both finish. Needs the TRAIN TOGETHER SQL block run once (SETUP-SYNC.md §9).
> The old `feat/train-together` branch (people search, unsanitised payload) is superseded.
>
> **Still old-looking and inconsistent with the rebuilt screens**: Weight,
> Photos, Coach, Settings, My gym, library, onboarding and the sheets (their
> titles are now sentence case, the rest is old). The Coach cannot yet create
> a new plan from chat or edit a non-main plan. Coach prompts still mention
> weekdays.
>
> Regression battery: **`tests/`** (14 Playwright suites, ~500 checks — see
> `tests/README.md`), all green. `tests/planui-test.js` drives Train and the
> plan screens through the real buttons. Serve with
> `python -m http.server 8099`; bump the SW `CACHE` on every shipped change.

Working plan for the app's UI/UX. **Update this file at the end of every
session:** tick off stages, add a line to the session log, adjust priorities.
Older batches and the session log up to 2026-08-21 are in
[`UI-UX-HISTORY.md`](UI-UX-HISTORY.md).

## Ground rules

- **[`UI-DESIGN.md`](UI-DESIGN.md) is the rulebook** for how the interface
  behaves. Read it before UI work and finish with its pre-ship checklist.
- Sizes and spacing come from the scales in `styles.css` (`--fs-*`, `--sp-*`),
  colours from the colour tokens. No new literal px font sizes or spacing, and
  no new inline `style=""` in templates: add a class.
- Flat and minimal: no shadows, blur or glow; tone and 1 px lines for depth.
- Vanilla HTML/CSS/JS, no build step, no dependencies; offline-first PWA.
- Bump `CACHE` in `service-worker.js` with every shipped change to cached
  assets. Bump `MEAL_SEED_VERSION` only if seed meals change.
- New interactive elements use the delegated `data-*` click-handler pattern.
- Class names are a contract with the tests: restyle, don't rename casually.

## Conventions added 2026-11-30

- **No browser dialogs.** Use `await uiConfirm(msg,{ok,cancel,danger})` and
  `await uiPrompt(msg,value,{label,ok})` (`app/util.js`); labels are specific
  verbs ("Delete plan"), never "OK". Tests answer them through `tests/dlg.js`
  with the usual `page.on('dialog', …)`.
- **Undo over confirm** for reversible deletes: `toastAction(msg,'Undo',fn)`.
  A plain `toast()` never replaces a live Undo.
- **Icons are Lucide** (lucide.dev, ISC licence), copied one by one into the
  SVG sprite in `index.html` as `#i-name`. No emoji as icons in new UI.
- **Sub-screens** start with `.subhead`: `.iconbtn` back button (`#i-back`),
  `h2.vt` title, optional action. Icon-only buttons carry `aria-label` + `title`.
- Sheets (`openModal`) return focus to the button that opened them; closing a
  sheet no longer touches the session's rest timer or wake lock.

## Explicitly rejected (don't revisit without new reasons)

- Swipeable tab gestures — conflicts with scroll and the browser/PWA
  back-swipe.
- Any charting/animation/framework dependency — breaks the no-build,
  drag-anywhere-to-host principle.

## Session log

| Date | Session summary |
|---|---|
| 2026-12-03 | **Home as a summary, Food as a diary** (`fittrack-v64`, canvas row 13, boards 49–53). Home: calories, Quick (Add food, +250 ml water, Train now, Weigh in), four lines (eating/training/water/weight), this week numbers, coach; always today. Food tab = `#view-diary` (`renderDiary`): 7-day strip, calories left, search box (→ Add food for the next meal), Next card + Build my next meal (`nextMealModal`, offline ranking of your meals), meals as folds, Move or copy a meal (`mealMoveModal`), Repeat a day with Undo. Add food: Favourites (`food.fav`) + Recent 8 before typing, "Your foods, meals and meal plan" (`foodBrowse`), results Yours / All foods; seed groups no longer listed. App reloads itself when an update arrives (`watchUpdates`, safe states only). The owner's "can't change lunch to breakfast" was a stale cached copy (Foods/Meal plan/My foods tabs). Research: MFP/MacroFactor/Cronometer/Lose It/Cal AI. Two reviews + verification. |
| 2026-12-03 | **Meal plan active/inactive + day arrows** (`fittrack-v65`). Food ⋯ → "Meal plan: active/inactive" (kv `mealPlan` {v:false}, in `SYNCED_KV`, global `MEALPLAN_ON` set in `loadProgram`). Inactive: `planMealsOnce()` returns none (Home eating row, diary Planned rows/Log it, Next card, Build my next meal, Add food search); the browse list still has it as "Meal plan (not followed)" (`planMealsOnce(meals,true)`); the coach context says it is off. Food ‹ › now step one day (the owner jumped a week back thinking it was yesterday). Next: **more than one meal plan** — sketched on canvas row 14 (boards 54–57, incl. sharing), awaiting approval. |
| 2026-12-03 | **Coach individualises from research** (`fittrack-v66`→`v67`). Deep research (5 researchers + writer + fact-check, report in `reports/Individualising strength coaching.md`, notes in `research_notes/`, both untracked). `coachSystem()` has an INDIVIDUALISE block: logs and training history before age; age changes tendon ramps, 1RM testing, protein per meal, power/balance work, not volume or frequency; background (untrained/active novice/returning/current); same programme for women and men; progression, stall and lighter-week rules; protein and goal-scoped calorie recalibration; red flags and referral; insights in CONTEXT yield to these rules. `nutritionTargets()` never goes below BMR; update_targets preview warns below BMR. Plan builder (`generateSystem`) follows the same rules. Two reviews. Next: setup questions for training background + yearly health check — sketched on canvas row 15 (boards 58–61), awaiting approval; then move weight/stall/deload rules into the app (INSIGHT_RULES still use the owner's kg thresholds). |
| 2026-12-03 | **Setup: training background + yearly health check** (`fittrack-v68`, canvas row 15, boards 58-61). Setup is 8 steps: new `background` (lifting never/past/now → years, since, optional best set; `obExp()` derives `training.experience`; validated, nothing pre-picked) and `health` (OB_HEALTH cond/symptoms/limit yes/no + pain areas; must be answered). A yes not cleared: `uiConfirm` offers "My doctor has cleared me"; `nutritionTargets()` holds calories at maintenance; plan/target previews warn on a cut; notes say so. `profileSummary()` adds BACKGROUND + HEALTH CHECK lines. Coach tab: `healthDue()` yearly row → `[data-obhealth]` (health step only), flagged row → `[data-obcleared]`. Editing with unchanged answers keeps the check and the OK. Two reviews + verification. |
| 2026-12-03 | **More than one meal plan** (`fittrack-v69`, canvas row 14, boards 54-57, `app/mealplans.js`). kv `mealPlans` (synced list; plans whose meals exist but are missing from the list come back as "Recovered meal plan", in memory) + kv `mealPlan` (followed id, false = none). Meals carry `planId` (none = `mp-default`). `planMealsOnce(meals, planId)`; skip markers (`skip:true`) hide starter meals; starters are never deleted. Screens `#view-mealplans` (native radios) and `#view-mealplan` (day folds, edit/add/remove via `foodSetSheet(..., place)`, ⋯ rename/copy/share/delete), New sheet (coach / copy / empty). Coach: context names the followed plan, `update_meal_plan.newPlanName` (and `mpNewIntent` from New → Ask the coach) makes a new unfollowed plan. Sharing: `shareByEmail()` + `claimShare()` shared with workout plans; `cleanSharedMealPlan()`. Review + verification. |
| 2026-12-03 | **Research rules run in the app** (`fittrack-v70`, `app/coach.js` INSIGHT_RULES). Weight pace as % of bodyweight (`insPct`), fat loss/recomp only (top 1% / 0.75%, lean 0.5%); stall asks for logging first, never a cut below BMR or before a health-check yes is cleared (`insCutOk`). Plateau = `insStalled()`: a lift trained in the last 21 days with no rise over its last 3 sessions (vs the session before, if within 8 weeks; 5+ year lifters only when falling). `deload-dip`: most weighted lifts trained steadily lately dipped together → lighter week, not a week off (the every-6th-week rule is gone). perLift: one entry per lift per day with `e1`. Review + verification. |
| 2026-12-01 (cont. 13) | **Ready-made plans** (`fittrack-v63`, canvas row 12): 5 templates fitted to your gym via shared `pickSwap`/`swapExTo`; setup offers them; also Train together (v61) and the describe restyle shipped earlier. Two reviews + verification, all fixed. |
| 2026-12-01 (cont. 14) | **Train together: verification fixes** (`fittrack-v61`). Started is set when the partner starts (sender sees "Sam is training" / "Sam finished", no Withdraw once started, so a result can't be lost); result PATCHes need a row back; a dead session returns to the sign-in gate; invites resolve the partner by the partnership id (`partner_id`), upgrade backfill for rows from the first SQL version; prototype check after the 60-char cut, null-prototype `bests`; on the receiver's Train the invite's Start together is the only main button; Home at 320 px shows one tile and folds the rest into one row; partner rows have text actions under the name; no "0 PBs"; emails break anywhere, other text doesn't; "You trained with Sam today". Tests: together 83. |
| 2026-12-01 (cont. 13) | **Train together: both reviews fixed** (`fittrack-v60`). Security: prototype-key exercise names dropped (`protoName`, own-key `exFind`, null-prototype maps); every request refreshes the token first and queued results are only dropped on 2xx/400/404/409; identity bound to the account (`to_user` stamped on answer, invites derive it), restricted deletes (declined requests stay), 20 pending requests max, one invite per pair per day, email ≤ 254, results must be objects, grants; the sender's invite link comes from the server row (`plan_id`/`day_key`). Usability: invites are tiles above your own hero/Next workout (max 3), Undo on Not today/Decline, names you choose for partners (synced kv `partnerNames`), Remove partner / Withdraw request / Withdraw invite, per-partner status in the sheet and on Train, partial-failure retry, "Day A, with Sam" title, exercises neither did on one line, "didn't log this workout" after the day, Check again, focus handling, recorder header "with Sam", Esc back to the invite sheet, tokens-only CSS. SETUP-SYNC recommends Confirm email + Secure email change. Tests: together 77. |
| 2026-12-01 (cont. 12) | **Train together, rebuilt from the approved design** (TogHome / TogInvite / TogPartner / TogDone; branch `feat/together2`, `fittrack-v59`). New `app/together.js` + `#view-togdone`; tables `partners` and `together` with triggers + RLS (block "TRAIN TOGETHER" in `supabase-schema.sql`). Partners added once by exact sign-in email and must accept (Home tile or the sheet); no user search or listing. Train hero: quiet "Train together" → sheet with your partners (ticked, "Trained with you N times", "Waiting for X to accept") and one "Invite Sam" button. Invites show at the top of Home and as the Train hero ("Start together" / "Not today"); starting builds your own session from the cleaned exercises, prefilled from YOUR history. On finish each side PATCHes a small cleaned summary (the addressee's PATCH also sets `started`: the safe point, since a draft is device-local and discardable); History row and the finish card open "Day B, with Sam" (both sides only once both finished; the partner's numbers are never stored). Fixes the old attempt's four problems: payload cleaned with `cleanPlanEx`/`cleanStr`/`cleanNum` and escaped; sender email stamped by the database, names from it; nothing marked used before a workout is saved; no people search. Tests: together 51; all suites green. |
| 2026-12-01 (cont. 6) | **Rebuild, part 8: exercise library.** Three screens designed (canvas row 7), approved, built: search, "Only what I can do" switch (on), a Filter sheet of movements, rows by movement with "done N times"; an exercise page (what you need, how to do it, history, alternatives) and a new "Add to a plan" (pick the plan/day, Undo). Two reviews fixed before deploy: adding to a new empty plan always failed; Undo with the day screen open could bring the exercise back; "Show more" cut across movement groups; closing the filter left the list out of step; names (CARs, Romanian, Y) mangled and DB/KB now spelled out; searching by muscle or plain words (shoulders, legs, abs, upper back, dumbbell) found nothing; muscle jargon (front-delts) replaced by plain words; exercises with no steps now say so; messages lost behind the Undo toast; focus on open, after Show, Undo and add; the toast no longer covers Add; one heading per page; a sync no longer repaints the library. 87 catalog exercises still have no written steps (to do). SW → `fittrack-v50`. |
| 2026-12-01 (cont. 5) | **Rebuild, part 7: My gym.** Four screens designed (canvas row 6), approved, built: a list of rows (where you train, each kind of kit, whether your plan fits), an editor per kind (dumbbells/kettlebells/bands lists, barbell with max load and plate − / +, a stations tick grid). Two reviews fixed before deploy: "Cable machine" unlocked every gym machine (equipment matching is now per item and exact: a dip belt, tricep rope, boxing gloves or dumbbell rack no longer count); the browser blocked weights like 6.8 kg; Undo could duplicate or unsort; "Both" didn't stick without a profile (now `EQUIP.gymType`); typed items folded into ticks and could be deleted by unticking (stations now tick by exact names, anything else stays under "Also"); messages lost behind the Undo toast (inline errors and a live region); focus lost after confirm/fix/undo/add; plan rows in plain words with "Swap exercises"; rower and exercise bike split; bands can repeat ("thin ×2"); a sync no longer repaints My gym. SW → `fittrack-v48`. |
| 2026-12-01 (cont. 4) | **Rebuild, part 6: Weight.** Two screens designed (canvas row 5), approved, built: one big number and a sentence, chart, one Weigh in button, photos row, history rows that open to change or remove (with Undo); first-time empty state. Two reviews fixed before deploy: the week comparison used single noisy days and could reach back months (now the 7-day average this week vs last); a passed goal still said "to go" (direction from start vs goal); history lost the year; two weigh-ins on one day sorted at random (now stamped `ts`); 0 kg accepted; Undo could create a second weight for a day; no goal broke the chart; a far-away goal squashed it (arrow note now); the chart didn't redraw on resize; chart rebuilt to the design (round gridlines on the right, dates below, no faint joining line, ring on the tapped dot, a spoken description with the numbers); photos row no longer loads every image; focus kept after Show all and Remove; button says "Change today's weigh-in" when there is one. SW → `fittrack-v45`. |
| 2026-12-01 (cont. 3) | **Rebuild, part 5: Settings.** Three screens designed (canvas row 4), approved, built: Settings as a full screen of rows that save at once, Daily targets with a live macro sum and one Save, an erase dialog that needs ERASE typed, coach usage in rand (`ZAR_PER_USD`). Two reviews fixed before deploy: Back from Settings opened via My gym went to the wrong screen; erase dialog let focus escape; decimals printed as "2,150,5"; editing your profile from Settings landed on Coach; erase didn't push last changes first; a sync redrew Settings; focus hidden under the menu and the Save bar (scroll padding, non-sticky bar on short phones); backup left out plans and your own exercises (now included); switch touch area; reminders blocked/unsupported explained to everyone; focus on open and after sheets; inline calorie error; row dividers; long emails; AI key row only when it matters; every sheet named by its title. SW → `fittrack-v43`. |
| 2026-12-01 (cont. 2) | **Rebuild, part 4: first-time setup.** Seven screens designed (canvas row 3), approved, built. Two independent reviews (correctness; usability vs design) fixed before deploy: Back while a plan was being made broke the screen; the plan preview's Back went to step 6; the kit step lost its ticks after the profile was saved; "Both" planned as home-only; editing a profile overwrote targets set by you or the coach; a sync repainted setup mid-answer; answers shown as picked weren't saved; guessed starter weights were treated as real (My gym now asks "Check your weights", the coach is told); a new person's kit picked up the owner's gym settings; the starter plan was the owner's barbell plan (now swapped to your equipment); sex is asked, not assumed; range checks with a message by the field; status, Stop and plain errors while the plan is made; one centred column on desktop; h1 per screen; allergies in the visible food field; skipped setup shows "Finish setting up" on Home. Tests: onboard 41. SW → `fittrack-v41`. |
| 2026-12-01 (cont. 11) | **Home dashboard + Add food plate** (`fittrack-v57`, canvas row 10): Home in sections of tiles (calories + macro bars; Add food beside Water; Meals as folds holding the day's entries; Training and body tiles; This week; coach). Add food: Recent (last 10), folded My foods / My meals / Meal plan (days folded) / groups; tolerant search (yogurt=yoghurt, plurals, "200 g" carried); every food through one amount sheet onto the plate; "+" adds a serving each tap; plate sheet to check/change/remove, then one button logs it. Two reviews + two verification passes, all fixed. |
| 2026-12-01 (cont. 10) | **Exercise history rebuilt** (`fittrack-v56`, canvas row 9): one best, a chart of the heaviest set / longest interval / most reps (`drawExhChart`, 14 px labels, redrawn on resize and theme), rows per session (read-only mid-workout), PB badge outlined; rounds and bodyweight handled; rest bar moved outside the session view so a peek keeps it, with "Back to the workout". Also shipped: tray lists chosen foods (v54), water sizes + custom amount (v55). NEXT: Home dashboard + Food redesign (plate model) — see the Food UX investigation in this session. |
| 2026-12-01 (cont. 9) | **Smaller items** (`fittrack-v53`): Food A–Z + "Common foods" on first run, one "New…" sheet, meal plan starts at the viewed day (own meals after), "Olive oil 1 tbsp" hidden (`hidden:true`, never deleted; food seed v1), Home eaten list by meal with subtotals, "This week" row from the Coach's own stats (`weekGlance`), recorder: Remove set below Set done, only target + last time (best when no last time), steps under "How to do it", "max reps" / "estimated 1-rep max", Finish/Save one word; light-theme text tokens `--c-ink`, `--accent-text`; Home render guard. Both reviews fixed. |
| 2026-12-01 (cont. 8) | **Rebuild: Coaching notes** (`fittrack-v52`), from canvas row 8 (boards 32–35). Training note rewritten as plain rows (no weekdays, no RPE/AMRAP/Zone jargon), changed-targets and changed-plan boxes, goal-aware notes for other people, search with Clear and one-pass highlighting, targets screen returns to where it was opened from. Both reviews fixed. |
| 2026-12-01 (cont. 7) | **Rebuild: the remaining sheets + exercise steps** (`fittrack-v51`). Every sheet now uses the shared helpers; meal and recipe share `foodSetSheet` (find a food and type the amount inside the sheet; grams for weight foods, counts otherwise; untouched rows keep their stored amounts; a recipe with a deleted food must lose it before saving). Unsaved-changes question, Escape steps back a pane, picker chips no longer squashed, "½ medium" foods ask for servings. 87 exercises got 4-step instructions (checked by a second agent: safety bars, thumbs round the bar, no "hike"); catalog fixes: preacher curl one-arm, trap-bar deadlift needs a trap bar, hip thrust needs a bench. Both reviews fixed. |
| 2026-12-01 (cont.) | **Rebuild, part 3: sheets + Coach.** Six screens designed (canvas row 2) and approved, then built: amount sheet, change an eaten food, weigh-in, new food (per 100 g / 100 ml / item), Coach (This week rows, Worth knowing, ⋯ menu, Sign in row, "No thanks / Make the change"), Home coach row. Independent review fixed before deploy: keyboard focus hidden under the chat box/menu (scroll padding), ⋯ menu ignored Escape and stayed open after leaving, a due weekly review vanished once a chat existed, "Sign in" opened Settings instead of sign-in, amount fields not focused, weigh-in "last time" ignored a changed day, AI values unescaped in suggestion titles, no ml option for new foods. Tests: coach 53, food 30, stage7 24. SW → `fittrack-v39`. |
| 2026-12-01 | **Rebuild, part 2: workout recorder, Home, Food.** Recorder (one exercise open, two big fields, ± 2.5 kg, one "Set N done", Enter = done, rest bar that counts up once over, "Start N s" clock for intervals, Finish drops never-done sets after asking, past workouts open as done sets). Home (calories left, one "Add food", plain rows). Food (one box that searches and describes, "+" tray with one "Add to <meal>" button). Two independent reviews (correctness; usability across the app). Fixed from them: double taps logged foods twice, added tray items twice and ticked two sets; a partial workout shrank the exercise next time; weight "Change" created a duplicate weigh-in; Food gave no sign it was logging to another day, and saving an old workout moved Home to that date; a deleted food stuck in the tray; the interval clock could mark the wrong interval; weight carry-forward flattened ramps; Back asked to save unchanged workouts (dialog now has "Keep editing"); Enter in the Food box spent an AI request on a plain search; wrong "Offline" message; amount sheet ignored the last amount and bypassed the tray; remove from Home now has Undo; "3 eggs" instead of "3 × 1 egg"; dead CSS removed. The usability review's findings for the not-yet-rebuilt screens are the plan for stages 5–8 above. A third review checked the fixes. Tests: food 29, train3 77. SW → `fittrack-v37`. |
| 2026-11-30 (cont. 3) | **Rebuild, part 1: Train + plans + History.** After the owner said the app was still cluttered and that features had been bolted on, work stopped and a six-screen design was drawn and approved (artifact link in the status block). Train and the plan screens were then REPLACED: old Train (day list, week card, kit card, recent sessions), the plan-list sheet, the old plan screen and the workout-editor screen are gone. Three independent reviews (correctness, design/usability, regressions/tests) ran before deploy; fixed from them: leaving or starting from a day screen re-stamped the plan and could overwrite newer synced changes (the day screen now always paints the STORED plan and leaving never writes); "Apply swaps" on a one-day main plan was silently undone; removing a day's last exercise reordered the plan on Undo (now refused for multi-day plans); one-day plans logged workouts under a stale name; a frozen rest banner leaked into later sessions; dismissing the unfinished-workout dialog resumed the old workout (now "Keep it" does nothing); picker had nothing to browse (type chips, "+" rows that stay ticked); mobility drills got strength defaults; toasts covered the main button; My gym / library Back always went to Train; nav tab not lit on sub-screens; light-theme contrast; History lost its scroll position. `tests/planui-test.js` added (40 checks through real buttons); `tests/dlg.js` now lets the first handler answer. Also shipped earlier the same day: shared plans are rebuilt from known fields (`cleanSharedPlan`) after a review found a script-injection path. SW → `fittrack-v33`. |
| 2026-11-30 (cont. 2) | **Plan redesign** (owner: tapping a plan switched it; a new plan could not be filled; days must not be weekdays; off-plan days and calories burnt). New `app/plans.js`: plan screen `#view-planview`, workout editor `#view-dayedit` (replaces `editDayModal`), `nextWorkout()`, `dayTitle/dayName/daySub` (strip weekday suffixes for display), `otherDayModal`, activities + `kcalEst` ((MET × effort − 1) × kg × hours, MET from the Compendium of Physical Activities) and `burntOn`. `startSession(dayKey, existing, planId)` starts any plan's workout; `resumeDraft()` resumes the self-contained draft even if its plan was deleted; sessions store `mins` (start → last logged set, capped 180). Second independent review: 13 defects fixed before deploy (endless "Resume it" dialog after deleting a draft's plan; weekday logic still driving week cards, kcal target, a "missed session" insight and the SW reminder; reused workout keys inheriting history, now unique `W…` keys; rename lost without blur; sessions left open inflating burn; activity edits not re-estimating; Undo after leaving the editor; negative numbers; non-main plans not normalised; activities counted as training by the insights engine). Home food box → growing textarea; chevrons and mic are drawn icons. Tests: plans 42, targets 26, train3 56; all suites green. SW → `fittrack-v31`. |
| 2026-11-30 (cont.) | **Logger stage + header + dialogs.** `session.js`: Options sheet, picker (`exPickModal`, catalog + plan-only exercises, gym-available first, already-in-session excluded), `SES.act` add/swap/remove/move via collect → mutate → redraw, swap keeps target/rest/set count and prefills weights from that exercise's own last session, `SES.flush()` on back and on tab hide (fixes the long-red "draft offered for resume" check), `sessionDoneInfo/Card/Action` + `planExFromSession`. An independent review agent found six defects, all fixed before commit: plan update could write into a different active plan (now tied to `planId`); Undo wiped by the "Rest done" toast; hidden Undo button still operable; Undo toast swallowing taps and wrapping at 320 px; plan targets derived from ticked sets only; four-KPI rows overflowing at 320 px (also on exercise history). train3-test → 56 checks; all suites green. SW → `fittrack-v29`. |
| 2026-11-30 | **Usability overhaul started.** Owner feedback recorded in the status block. Stage 1: sizing pass (tap targets 44–52 px, larger text, 52 px set tick and inputs in the logger, quiet delete, labelled plan-library actions; plans-test taps the plan name). Stage 2: type and spacing scales as tokens, all 86 font sizes and 162 spacing declarations in `styles.css` moved onto them, inline template font sizes too; Home water card restacked (it overflowed at 320 px) with "+250 ml / +500 ml / Undo". Docs: `UI-DESIGN.md` adopted as the rulebook, history split into `UI-UX-HISTORY.md`. All suites green except the earlier train3 "draft offered for resume". SW → `fittrack-v28`. |
