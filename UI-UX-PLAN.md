# FitTrack — UI/UX Enhancement Plan

> ## 📌 Current status (2026-11-30)
>
> **Usability overhaul in progress.** The owner and their family use this app
> daily; the 2026-11-30 feedback was: workout recorder poor, exercise library
> poor, hard to change or design a program, hard to invite a partner to train
> together, food library terrible to use, buttons crammed and hard to see.
>
> Stages:
> 1. [x] Sizing pass: tap targets 44–52 px, roomier set rows in the logger,
>    plan-library rows with labelled actions.
> 2. [x] Foundation (SW cache `fittrack-v28`): one type scale (`--fs-*`, 14 px
>    floor, 16 px body) and one spacing scale (`--sp-*`, 4 px base) in
>    `styles.css`; every font size and spacing value in the stylesheet now uses
>    them. Water card restacked with labelled buttons.
> 3. [x] Logger (SW cache `fittrack-v29`): Options sheet per exercise (swap /
>    move / remove), searchable exercise picker (also "+ Add exercise"), Undo
>    instead of confirm on deletes, draft flushed on leaving, finish summary
>    card on Train with "Save today's changes to your plan?". Also: one compact
>    sub-screen header (icon back button · title · action), header account menu
>    (Settings · About my plan · Invite someone), and in-app confirm/prompt
>    dialogs replacing every browser `confirm()` / `prompt()`.
> 4. [ ] Food: open on search + recents, multi-add, bigger seed, ranked search.
> 5. [ ] Program editing: edit an exercise in place, pick from the library,
>    new plan from a template instead of a `prompt()`.
> 6. [ ] Exercise library: pictures, missing cues and aliases, create-your-own
>    exercise.
> 7. [ ] Partner / family: one-link invite that links accounts and shares a plan.
> 8. [ ] Meals: rotation + swaps, and remove oats / separated egg whites from
>    the seed (owner's constraints).
>
> **Owner requests on 2026-11-30 still to design/build** (they reshape stages
> 5 and 7): tapping a plan should open it (view, edit, add exercises from the
> library) with "make active" as an explicit action; workouts must not be tied
> to weekdays (golf on Wednesday moves Day 2 to Thursday; mobility instead);
> off-plan sessions (mobility, kettlebell, walk, run) need to be loggable with
> calories burnt; train on the same plan as another registered user (Lisa), so
> she sees the same exercises that day while keeping her own plans and loads.
>
> Known gaps against [`UI-DESIGN.md`](UI-DESIGN.md), to close as each screen
> is rebuilt: ~230 inline `style=""` attributes in the templates; literal
> border-radius values; icon-only buttons (✎ ✕) without visible labels; canvas
> chart labels at 11 px; equipment-chip remove button is 36 px.
>
> Regression battery: **`tests/`** (13 Playwright suites, ~300 checks — see
> `tests/README.md`). Serve with `python -m http.server 8099`; bump the SW
> `CACHE` on every shipped change. Known red before this work:
> train3-test "draft offered for resume".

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
| 2026-11-30 (cont.) | **Logger stage + header + dialogs.** `session.js`: Options sheet, picker (`exPickModal`, catalog + plan-only exercises, gym-available first, already-in-session excluded), `SES.act` add/swap/remove/move via collect → mutate → redraw, swap keeps target/rest/set count and prefills weights from that exercise's own last session, `SES.flush()` on back and on tab hide (fixes the long-red "draft offered for resume" check), `sessionDoneInfo/Card/Action` + `planExFromSession`. An independent review agent found six defects, all fixed before commit: plan update could write into a different active plan (now tied to `planId`); Undo wiped by the "Rest done" toast; hidden Undo button still operable; Undo toast swallowing taps and wrapping at 320 px; plan targets derived from ticked sets only; four-KPI rows overflowing at 320 px (also on exercise history). train3-test → 56 checks; all suites green. SW → `fittrack-v29`. |
| 2026-11-30 | **Usability overhaul started.** Owner feedback recorded in the status block. Stage 1: sizing pass (tap targets 44–52 px, larger text, 52 px set tick and inputs in the logger, quiet delete, labelled plan-library actions; plans-test taps the plan name). Stage 2: type and spacing scales as tokens, all 86 font sizes and 162 spacing declarations in `styles.css` moved onto them, inline template font sizes too; Home water card restacked (it overflowed at 320 px) with "+250 ml / +500 ml / Undo". Docs: `UI-DESIGN.md` adopted as the rulebook, history split into `UI-UX-HISTORY.md`. All suites green except the earlier train3 "draft offered for resume". SW → `fittrack-v28`. |
