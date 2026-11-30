# FitTrack — UI/UX Enhancement Plan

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
> 2. [ ] Workout recorder (in progress on branch `feat/rebuild-logger`): one
>    exercise open at a time, two large fields, one "Set N done" button, rest
>    bar at the bottom.
> 3. [ ] Home (calories left, one "Add food" button, next workout, eaten today).
> 4. [ ] Food / Add food (search or describe, usual foods with "+", one
>    "Add to <meal>" button).
> 5. [ ] Sheets and dialogs (sentence case, one button style), My gym, library.
> 6. [ ] Coach, Settings.
>
> **Parked, NOT deployable as is** (local branch `feat/train-together`): train
> together with any registered user + people search. Review found the invite
> payload unsanitised (script injection), sender identity spoofable, and the
> invite consumed before anything is saved. Rebuild it on the new screens with
> `cleanSharedPlan`-style sanitising and the SQL hardening from that review.
>
> **Still old-looking and inconsistent with the rebuilt screens**: the workout
> recorder, Home, Food, Weight, Coach, Settings, My gym, library, every sheet
> title (uppercase). The Coach cannot yet create a new plan from chat or edit a
> non-main plan. Coach prompts and Home's next-up card still mention weekdays.
>
> Regression battery: **`tests/`** (14 Playwright suites, ~470 checks — see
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
| 2026-11-30 (cont. 3) | **Rebuild, part 1: Train + plans + History.** After the owner said the app was still cluttered and that features had been bolted on, work stopped and a six-screen design was drawn and approved (artifact link in the status block). Train and the plan screens were then REPLACED: old Train (day list, week card, kit card, recent sessions), the plan-list sheet, the old plan screen and the workout-editor screen are gone. Three independent reviews (correctness, design/usability, regressions/tests) ran before deploy; fixed from them: leaving or starting from a day screen re-stamped the plan and could overwrite newer synced changes (the day screen now always paints the STORED plan and leaving never writes); "Apply swaps" on a one-day main plan was silently undone; removing a day's last exercise reordered the plan on Undo (now refused for multi-day plans); one-day plans logged workouts under a stale name; a frozen rest banner leaked into later sessions; dismissing the unfinished-workout dialog resumed the old workout (now "Keep it" does nothing); picker had nothing to browse (type chips, "+" rows that stay ticked); mobility drills got strength defaults; toasts covered the main button; My gym / library Back always went to Train; nav tab not lit on sub-screens; light-theme contrast; History lost its scroll position. `tests/planui-test.js` added (40 checks through real buttons); `tests/dlg.js` now lets the first handler answer. Also shipped earlier the same day: shared plans are rebuilt from known fields (`cleanSharedPlan`) after a review found a script-injection path. SW → `fittrack-v33`. |
| 2026-11-30 (cont. 2) | **Plan redesign** (owner: tapping a plan switched it; a new plan could not be filled; days must not be weekdays; off-plan days and calories burnt). New `app/plans.js`: plan screen `#view-planview`, workout editor `#view-dayedit` (replaces `editDayModal`), `nextWorkout()`, `dayTitle/dayName/daySub` (strip weekday suffixes for display), `otherDayModal`, activities + `kcalEst` ((MET × effort − 1) × kg × hours, MET from the Compendium of Physical Activities) and `burntOn`. `startSession(dayKey, existing, planId)` starts any plan's workout; `resumeDraft()` resumes the self-contained draft even if its plan was deleted; sessions store `mins` (start → last logged set, capped 180). Second independent review: 13 defects fixed before deploy (endless "Resume it" dialog after deleting a draft's plan; weekday logic still driving week cards, kcal target, a "missed session" insight and the SW reminder; reused workout keys inheriting history, now unique `W…` keys; rename lost without blur; sessions left open inflating burn; activity edits not re-estimating; Undo after leaving the editor; negative numbers; non-main plans not normalised; activities counted as training by the insights engine). Home food box → growing textarea; chevrons and mic are drawn icons. Tests: plans 42, targets 26, train3 56; all suites green. SW → `fittrack-v31`. |
| 2026-11-30 (cont.) | **Logger stage + header + dialogs.** `session.js`: Options sheet, picker (`exPickModal`, catalog + plan-only exercises, gym-available first, already-in-session excluded), `SES.act` add/swap/remove/move via collect → mutate → redraw, swap keeps target/rest/set count and prefills weights from that exercise's own last session, `SES.flush()` on back and on tab hide (fixes the long-red "draft offered for resume" check), `sessionDoneInfo/Card/Action` + `planExFromSession`. An independent review agent found six defects, all fixed before commit: plan update could write into a different active plan (now tied to `planId`); Undo wiped by the "Rest done" toast; hidden Undo button still operable; Undo toast swallowing taps and wrapping at 320 px; plan targets derived from ticked sets only; four-KPI rows overflowing at 320 px (also on exercise history). train3-test → 56 checks; all suites green. SW → `fittrack-v29`. |
| 2026-11-30 | **Usability overhaul started.** Owner feedback recorded in the status block. Stage 1: sizing pass (tap targets 44–52 px, larger text, 52 px set tick and inputs in the logger, quiet delete, labelled plan-library actions; plans-test taps the plan name). Stage 2: type and spacing scales as tokens, all 86 font sizes and 162 spacing declarations in `styles.css` moved onto them, inline template font sizes too; Home water card restacked (it overflowed at 320 px) with "+250 ml / +500 ml / Undo". Docs: `UI-DESIGN.md` adopted as the rulebook, history split into `UI-UX-HISTORY.md`. All suites green except the earlier train3 "draft offered for resume". SW → `fittrack-v28`. |
