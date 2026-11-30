# UI-DESIGN.md

Research-based UI design rules for this project. **Any agent writing or changing interface code must read this file first and finish every UI task with the pre-ship checklist at the end.**

This document is self-contained, **stack-agnostic**, and **style-agnostic**. It works with any framework, styling system, or platform. It defines how good UI *behaves*; the project's design tokens define how it *looks*.

Rules cite their basis in brackets, e.g. **[WCAG 2.5.8]**, **[NN/g]**, **[Baymard]**. Rules that are established practice rather than measured findings are marked **[Convention]**. Full references are at the end.

If a request conflicts with a rule here, say so before writing code and ask which wins. Never silently break a rule.

---

## 0. How to apply this document

**Order of authority**
1. Explicit instruction in the current task
2. The project's design tokens / brand direction
3. The project's own conventions and agent instructions
4. This document
5. Platform guidelines (Apple HIG, Material Design) for native apps
6. Framework, component-library, and browser defaults

Never let a lower level override a higher one. Never fall back to a component library's default styling when the project defines its own.

**If the project has no design tokens yet:** before building UI, propose a minimal token set (colour roles for light and dark, spacing scale, type scale, radii, shadows/elevation, motion durations and easing) and confirm it. Do not build components on ad-hoc values.

**Compliance baseline:** WCAG 2.2 Level AA is the minimum for all user-facing work. WCAG 3 is still a working draft; do not target it instead of 2.2. **[W3C]**

---

## 1. Foundational heuristics

Every screen should satisfy Nielsen's 10 usability heuristics; the rest of this document puts them into practice. **[NN/g]**

1. Visibility of system status
2. Match between the system and the real world
3. User control and freedom (undo, cancel, exit)
4. Consistency and standards
5. Error prevention
6. Recognition rather than recall
7. Flexibility and efficiency of use
8. Aesthetic and minimalist design
9. Help users recognise, diagnose, and recover from errors
10. Help and documentation

Supporting laws **[Laws of UX]**:
- **Jakob's Law:** users expect your product to work like the others they use. Follow established patterns.
- **Hick's Law:** decision time grows with the number of choices. Limit options per decision.
- **Fitts's Law:** large, close targets are faster to hit. Size and place important targets accordingly.
- **Aesthetic–usability effect:** attractive designs are perceived as easier to use. Polish matters, never at the cost of function.
- **Von Restorff effect:** the item that differs is remembered. Reserve emphasis for what matters.
- **Tesler's Law:** complexity can't be removed, only moved. Absorb it into the system, not onto the user.
- **Gestalt principles** (proximity, similarity, common region, continuity, figure/ground): grouping is perceived from layout before content is read.

---

## 2. Design tokens, never magic values

- All colour, spacing, sizing, radius, shadow, typography, elevation, z-index, and motion values come from a single source of design tokens. **[Convention; W3C Design Tokens Community Group]**
- **Forbidden:** literal colour values, one-off pixel values, or inline styles in components for anything a token covers.
- If a needed value has no token, stop and propose adding one. Never inline it "just this once".
- Use tiers: primitive tokens (raw palette and scales) → semantic tokens by role (`surface`, `surface-raised`, `text`, `text-muted`, `border-subtle`, `accent`, `danger`, `success`) → component tokens only where needed. Components reference semantic or component tokens, never primitives. **[Material Design 3; DTCG]**
- Theming (light/dark, high contrast, brand variants) remaps semantic tokens. Components never contain theme-specific overrides.
- Every semantic colour pairing passes contrast (§5) in every theme.

---

## 3. Layout and visual hierarchy

- Each screen or section has **one** primary action. Everything else is visibly secondary, tertiary, or a link. **[Hick's Law; Von Restorff]**
- Build hierarchy with size, weight, contrast, and position. Colour alone never signals importance. **[WCAG 1.4.1]**
- Users scan rather than read. Put the most important content and keywords where the eye lands first (top-left in LTR layouts) and front-load headings. **[NN/g eyetracking]**
- Headings follow logical order (level 1 → 2 → 3), are never chosen for visual size, and there is one top-level heading per page or screen. **[WCAG 1.3.1, 2.4.6]**
- Use one spacing scale (4px- or 8px-based) and only its steps. **[Material Design; Convention]**
- **Proximity:** related items sit closer together than unrelated ones. Space between groups is visibly larger than space within groups. **[Gestalt]**
- Parents control spacing between children (gap/stack/layout primitives); avoid ad-hoc margins on individual children. **[Convention]**
- Content has a maximum width and consistent edge gutters (≥ 16px on small screens).
- Align to a consistent grid and left edge. Avoid centred body text beyond two lines.
- If everything is emphasised, nothing is. Default to quiet; emphasise sparingly.

---

## 4. Typography

**Typeface selection**
- Choose by legibility traits and brand fit, not serif vs sans serif; research finds no legibility difference between the categories. **[Richardson 2022]**
- No single font is fastest for all readers, and preference doesn't predict reading speed. Pick a highly legible face and let users scale text. **[Wallace et al. 2022]**
- Required traits for body text: generous x-height, open apertures, distinguishable I/l/1 and O/0, moderate stroke contrast (no fragile hairlines), a full weight range or variable font, tabular figures, and support for every required language. **[Convention]**
- Maximum two families (display + text), or one superfamily. Fonts must not block rendering of content.

**Size**
- Body text: 16px minimum on all devices; 18–20px for long-form reading. Readability and comprehension improve with size up to roughly 18pt. **[Rello et al. 2016]**
- Dense UI (tables, dashboards, controls): 14px absolute minimum, 16px preferred.
- Size text in relative units so user font settings are respected. **[WCAG 1.4.4]**
- Judge size by x-height, not nominal px: fonts at the same size can render very differently.

**Scale and hierarchy**
- Use a modular scale with one fixed ratio: ~1.2–1.25 for dense UI, ~1.333–1.5 for editorial or marketing. 5–7 sizes total; nothing outside the scale. **[Convention]**
- Build hierarchy by changing at least two properties (size + weight, or weight + spacing), not size alone.
- Fluid sizing between breakpoints is allowed, within the scale's min/max values.

**Line length and spacing**
- Body text: 50–75 characters per line, targeting ~60–66. Mobile: ~35–50. **[Dyson & Kipping 1998; Dyson & Haselgrove 2001; Bringhurst]**
- Line-height: 1.4–1.6 for body text; 1.1–1.25 for headings. **[WCAG 1.4.12; Convention]**
- Paragraph spacing ≥ 0.75× the body size; space above a heading larger than below it. **[Gestalt proximity]**
- Layout survives user overrides of line-height 1.5×, paragraph spacing 2×, letter spacing 0.12×, word spacing 0.16× without clipping or overlap. **[WCAG 1.4.12]**
- Text remains usable at 200% zoom. **[WCAG 1.4.4]**

**Style details**
- No long runs of ALL CAPS (slower to read); reserve them for short labels, with slight positive letter-spacing (~0.05em). **[Tinker legibility research]**
- Italics only for short emphasis; they reduce readability, especially for dyslexic readers. **[Rello et al.]**
- Slight negative tracking for large headings only; never tighten body text.
- Left-align body text in LTR languages. No justified text on the web.
- Numbers in tables, prices, stats, and counters use tabular figures.
- Never use images of text where real text would work. **[WCAG 1.4.5]**

---

## 5. Colour and contrast

- Text contrast **≥ 4.5:1**; large text (≥ 24px, or ≥ 18.66px bold) **≥ 3:1**. **[WCAG 1.4.3]**
- UI component boundaries, states, focus indicators, and meaningful graphics **≥ 3:1** against adjacent colours. **[WCAG 1.4.11]**
- Never convey meaning by colour alone; pair it with text, an icon, or a pattern. An error is colour **and** message **and** icon. **[WCAG 1.4.1]**
- Placeholder text and any text that carries information must meet contrast. **[WCAG 1.4.3]**
- Reserve the accent colour for interactive and key elements, not decoration. **[Von Restorff]**
- Support the user's light/dark preference via token remapping, and check contrast in both themes. **[Apple HIG; Material Design 3]**
- Perceptual contrast tools (e.g. APCA) can help with thin or coloured text, but WCAG 2.2 ratios remain the pass/fail standard. **[W3C status]**

---

## 6. Components and consistency

- The same thing looks and behaves the same everywhere. Before creating a component, look for an existing one and reuse or extend it. **[NN/g heuristic 4]**
- Every interactive element defines all relevant states: **default, hover, focus, active/pressed, disabled, loading, selected, error**. Missing states are bugs. **[Material Design; Convention]**
- Components with the same function are labelled consistently across screens. **[WCAG 3.2.4]**
- Button labels are verb-first and specific ("Save changes", "Delete 3 files"), never vague ("Submit", "OK", "Click here"). **[NN/g; Baymard]**
- Links are recognisable as links in body text, and link text makes sense out of context. **[WCAG 2.4.4]**
- Icon-only controls have an accessible name and, on pointer devices, a visible tooltip or label. Unlabelled icons are frequently misunderstood. **[WCAG 4.1.2; NN/g]**
- Prefer native/platform controls over custom rebuilds; custom controls replicate native keyboard, focus, and screen-reader behaviour. **[WAI-ARIA APG]**
- Nothing changes context (navigates, submits, opens windows) merely because an element receives focus or input; only on explicit action. **[WCAG 3.2.1, 3.2.2]**
- Modals are a last resort: use them only for tasks that must interrupt. Every modal can be closed with a visible close control and Escape, traps focus while open, and returns focus on close. **[NN/g; WAI-ARIA APG]**

---

## 7. Navigation and header

**Visibility**
- **Desktop: primary navigation is always visible.** Never hide it behind a hamburger. Hidden navigation is less discoverable and makes users significantly slower, with the largest penalty on desktop. **[NN/g hidden-navigation study]**
- **Mobile:** a collapsed menu is acceptable, but make it findable. Label the toggle "Menu", not just an icon, and show the 2–4 most important destinations visibly where possible (combo navigation). **[NN/g]**
- App-like products on mobile: a bottom tab bar with 3–5 destinations beats a hamburger. **[Apple HIG; Material Design]**

**Structure and labels**
- Follow conventions: logo/brand top-left linking to the home page; primary links across the top; utility items (search, account, cart, settings) top-right. **[Jakob's Law; NN/g]**
- Navigation appears in the same place and order on every page. **[WCAG 3.2.3]**
- 5–7 top-level items. Use specific labels in users' language, front-loaded with the distinguishing word; avoid vague labels like "Solutions", "Resources", or "Explore". **[Hick's Law; NN/g]**
- Show where the user is: highlight the current section visually and with the "current page" accessibility attribute. Use breadcrumbs on sites more than two levels deep. **[NN/g; WCAG 2.4.8]**
- On content-heavy sites, provide visible search (a field or a labelled search control) in the header. **[NN/g]**

**Dropdowns and mega menus**
- Mega menus suit large sites: they show second-level options at once in grouped columns with headings. **[NN/g; Baymard]**
- Hover-opened menus need a **300–500ms hover delay** to stop accidental "flickering" opens. **[Baymard]**
- Hover is never the only trigger: menus also open on click/tap and by keyboard, close with Escape, and stay open while the pointer moves into them. **[WCAG 1.4.13, 2.1.1]**
- Parent items that open menus should also be reachable destinations (or the menu includes an "All …" link).
- Use the disclosure pattern (a button controlling a list of links) for site navigation, not application-menu roles. **[WAI-ARIA APG]**

**Sticky headers**
- Use a sticky header only if users need frequent access to navigation, search, or key actions. **[NN/g]**
- Keep it short (especially on mobile), opaque (never translucent over content), and free of delayed or showy animation. A header that hides on scroll-down and reappears on scroll-up is a good compromise. **[NN/g]**
- It must never hide focused elements or anchor-link targets (offset scroll positions accordingly). **[WCAG 2.4.11]**

**Accessibility**
- Wrap navigation in a navigation landmark; label each one if there is more than one.
- Provide a "Skip to content" link as the first focusable element. **[WCAG 2.4.1]**
- An open mobile menu traps focus, closes with Escape, and returns focus to its toggle.
- Touch targets in navigation are 44–48px. **[Apple HIG; Material Design]**

---

## 8. Footer

- Treat the footer as real navigation: users go there for important information and when they're lost. **[NN/g]**
- Choose the pattern by site size **[NN/g]**:
  - **Minimal** (legal links only): small sites and focused apps
  - **Expanded** (3–5 grouped columns with headings): most content and marketing sites
  - **Fat footer** (sitemap-style): large sites with deep structure
- Include what users expect: contact/support, about, privacy, terms, cookie settings, secondary navigation, trust or compliance information the site requires, and copyright. Social links only if they matter to users. **[NN/g; Convention]**
- Group links under clear column headings; keep each group short. No unstructured link dumps. **[Convention]**
- On mobile, stack columns and collapse large footers into accordions; keep link spacing within tap-target minimums. **[WCAG 2.5.8]**
- If a page uses infinite scroll, the footer becomes unreachable: use "Load more" instead, or surface essential footer links elsewhere. **[NN/g]**
- Use a single page-level footer landmark, real headings for column titles, and full contrast (footers are a common contrast failure). **[WCAG 1.3.1, 1.4.3]**

---

## 9. Feedback and system status

Response-time limits from perceptual research **[Miller 1968; NN/g]**:
- **≤ 0.1s** feels instantaneous: every action shows visible feedback (pressed state, highlight) within this window.
- **≤ 1s** keeps the user's flow: no indicator needed, but avoid exceeding this for navigation.
- **1–10s:** show a loading indicator (spinner or skeleton).
- **> 10s:** show determinate progress, allow cancelling, and let users do something else.

Rules:
- Use optimistic updates for low-risk actions; roll back clearly on failure. **[Convention]**
- Loading placeholders match the final layout so content doesn't shift. **[Core Web Vitals: CLS]**
- Design every data-driven view for all states: **loading, empty, error, partial, populated**. Empty states explain what belongs there and offer the next step. **[NN/g]**
- Status messages (saved, error, results updated) are announced to assistive technology without moving focus. **[WCAG 4.1.3]**
- Success confirmations are brief and non-blocking.
- Destructive actions require confirmation **or** offer undo. Prefer undo. **[NN/g heuristics 3 & 5]**
- Always provide a clear way out: cancel, back, close, Escape. **[NN/g heuristic 3]**

---

## 10. Forms and input

- Every input has a visible, persistent label. Placeholder text is never the label; placeholder-only fields increase errors, especially on mobile and for older users. **[Baymard; NN/g; WCAG 3.3.2]**
- Placeholders may only give a format example or hint that isn't needed to understand the field. **[Baymard]**
- Use the correct input type and autocomplete purpose so devices show the right keyboard and autofill works. **[WCAG 1.3.5]**
- **Validation timing:** validate inline but not prematurely, when the user leaves a field or has entered a complete value, not on every keystroke. Remove the error as soon as the input is corrected. Positive confirmation of valid fields helps. **[Baymard]**
- Still validate on submit, move focus to the first error (or an error summary), and keep all user input. **[Baymard; WCAG 3.3.1]**
- Error messages sit next to the field, are programmatically associated with it, and say what's wrong **and** how to fix it ("Password must be at least 8 characters", not "Invalid password"). **[WCAG 3.3.1, 3.3.3; Baymard]**
- Mark required/optional fields explicitly in text, not with an unexplained asterisk. **[Baymard; WCAG 3.3.2]**
- Never ask for information already provided in the same process; prefill or let users select it. **[WCAG 3.3.7]**
- No cognitive tests (memorising, transcribing, puzzles) to log in; allow paste and password managers. **[WCAG 3.3.8]**
- For legal, financial, or data-changing submissions, allow review, correction, or reversal before the final commit. **[WCAG 3.3.4]**
- Ask only for what's needed; single-column layouts. **[Baymard; NN/g]**
- Show progress while submitting and prevent double submission.

---

## 11. Accessibility (non-negotiable)

WCAG 2.2 AA in full. The most commonly violated points:

- **Semantics first:** proper headings, lists, landmarks, buttons vs links, tables for tabular data. ARIA fills gaps; it never replaces native semantics. **[WCAG 1.3.1, 4.1.2; WAI-ARIA APG]**
- **Keyboard:** everything operable by keyboard, logical focus order, no traps, Escape closes overlays, focus moves into opened dialogs and returns to the trigger on close. **[WCAG 2.1.1, 2.1.2, 2.4.3]**
- **Visible focus** on every interactive element, never removed without an equal replacement. Aim for ≥ 3:1 contrast and at least a 2px indicator. **[WCAG 2.4.7; 2.4.13 as target]**
- **Focus never obscured** by sticky headers, banners, or overlays. **[WCAG 2.4.11]**
- **Target size:** ≥ 24×24px minimum (or sufficient spacing) **[WCAG 2.5.8]**; design to **44×44pt / 48×48dp** for touch. **[Apple HIG; Material Design; WCAG 2.5.5]**
- **Dragging** always has a single-pointer alternative. **[WCAG 2.5.7]**
- **Reflow:** content works at 320px width without two-dimensional scrolling (except data tables, maps, and similar). **[WCAG 1.4.10]**
- **Orientation:** never locked unless essential. **[WCAG 1.3.4]**
- **Text alternatives:** meaningful images have alt text; decorative images are hidden from assistive tech. **[WCAG 1.1.1]**
- **Page titles** are unique and descriptive; content language is declared. **[WCAG 2.4.2, 3.1.1]**
- **Time limits** can be extended, adjusted, or turned off. **[WCAG 2.2.1]**
- **Hover/focus content** (tooltips, popovers) is dismissible, hoverable, and persistent. **[WCAG 1.4.13]**

---

## 12. Motion

- Motion explains change (where something came from or went, cause and effect); it is never decoration for its own sake. **[Material Design; NN/g]**
- Durations: ~100–200ms for small state changes, ~200–300ms for most transitions, up to ~400–500ms for large or full-screen ones. Exits faster than entrances. **[Material Design; NN/g]**
- Use easing from the tokens (decelerate on enter, accelerate on exit); no linear easing for UI movement. **[Material Design]**
- Respect the reduced-motion preference: remove or replace non-essential motion (parallax, zooms, large slides) with fades or instant changes. **[WCAG 2.3.3]**
- Nothing flashes more than 3 times per second. **[WCAG 2.3.1]**
- Anything that moves, auto-advances, or auto-updates for more than 5 seconds can be paused, stopped, or hidden. **[WCAG 2.2.2]**
- Avoid auto-rotating carousels; users miss or ignore their content. **[NN/g]**

---

## 13. Responsive and adaptive behaviour

- Design for the smallest supported screen first, then enhance upward. **[Convention; WCAG 1.4.10]**
- Components adapt to the space they're given, not only the viewport, where the platform supports it.
- Test at representative widths (320, 375, 768, 1024, 1440) or the platform's device classes, and at 200% zoom.
- Reorganise content for small screens; don't hide essential content or functionality.
- Place frequent actions within easy thumb reach on mobile. **[Fitts's Law]**
- Respect safe areas (notches, home indicators, rounded corners). **[Apple HIG; Material Design]**

---

## 14. Perceived speed

- A slow interface feels broken regardless of how it looks. Speed is a design requirement. **[NN/g]**
- Show the main content first; secondary elements can arrive after.
- Nothing jumps once it has appeared: reserve space for images, embeds, ads, and late-loading content. **[Core Web Vitals: CLS]**
- Interactions respond visibly within 200ms. **[Core Web Vitals: INP]**

---

## 15. Content and copy

- Plain, specific language in the user's terms, not internal or technical jargon. **[NN/g heuristic 2]**
- Front-load the important words in headings, buttons, links, and list items; keep paragraphs short. **[NN/g]**
- One name per concept across the whole product. **[NN/g heuristic 4]**
- Error messages say what happened, why (if useful), and how to fix it. No blame, no bare error codes. **[NN/g heuristic 9; Baymard]**
- Help is contextual and task-focused, shown where the question arises. **[NN/g heuristic 10]**
- One capitalisation style for UI text, applied consistently (sentence case unless the project specifies otherwise). **[Convention]**

---

## 16. Simplicity and efficiency

- Show only what's needed for the current task; reveal advanced options progressively. **[NN/g]**
- Recognition over recall: visible options, sensible defaults, recent items, search, autocomplete. **[NN/g heuristic 6]**
- Limit choices per decision; group and prioritise long lists. **[Hick's Law]**
- Minimise steps to the user's goal; offer accelerators (shortcuts, bulk actions, saved preferences) for frequent users without burdening novices. **[NN/g heuristic 7]**
- Every element must earn its place. When in doubt, remove it. **[NN/g heuristic 8]**

---

## 17. Ethical design (no deceptive patterns)

Deceptive patterns erode trust and are increasingly regulated (e.g. EU Digital Services Act, US FTC enforcement). **Never** implement:
- Confirmshaming ("No thanks, I don't like saving money")
- Pre-checked opt-ins for marketing, data sharing, or add-ons
- Hidden costs revealed only at the final step
- Fake urgency or scarcity
- Easy-to-join, hard-to-cancel flows
- Disguised ads, or button styling that buries the option users are more likely to want (e.g. a faint "Reject" beside a prominent "Accept")
- Repeated nagging after a user has declined

**[Mathur et al. 2019; deceptive.design; EU DSA Art. 25; FTC]**

---

## Pre-ship checklist

Run this before reporting any UI task as done. In your summary, state which items were verified and flag any that weren't.

**Foundations**
- [ ] No hard-coded design values; everything from semantic tokens
- [ ] One primary action per view; hierarchy clear without relying on colour
- [ ] Existing components reused

**Typography**
- [ ] Body text ≥ 16px (18–20px for long-form); all sizes from the type scale
- [ ] Line length 50–75 characters; line-height 1.4–1.6 body, 1.1–1.25 headings

**Navigation & footer**
- [ ] Primary navigation visible on desktop; mobile menu labelled
- [ ] Current location shown; hover menus have a delay and keyboard/click support
- [ ] Sticky header (if any) is short, opaque, and never hides focus
- [ ] Footer grouped, complete, and readable

**Interaction**
- [ ] All interactive states defined (hover, focus, active, disabled, loading, error)
- [ ] Loading, empty, error, and partial states handled for every data-driven view
- [ ] Feedback within 0.1s; indicators for anything over 1s
- [ ] Forms: visible labels, correct input types/autocomplete, well-timed inline validation, helpful errors, input preserved

**Accessibility**
- [ ] Contrast: 4.5:1 text, 3:1 large text and UI parts, in every theme
- [ ] Fully keyboard-operable; visible focus never obscured
- [ ] Targets ≥ 24px minimum, 44–48px for touch
- [ ] Works at 320px width and 200% zoom without loss of content
- [ ] Semantic structure correct; headings in order; alt text present
- [ ] Reduced-motion respected; nothing auto-moves without a pause control

**Quality**
- [ ] Main content appears first; no layout jumps once content has appeared
- [ ] Copy specific and consistent; actions verb-first
- [ ] No deceptive patterns

---

## References

**Standards**
- W3C, *WCAG 2.2* — https://www.w3.org/TR/WCAG22/
- W3C, *Understanding WCAG 2.2* — https://www.w3.org/WAI/WCAG22/Understanding/
- W3C, *WAI-ARIA Authoring Practices Guide* — https://www.w3.org/WAI/ARIA/apg/
- W3C, *WCAG 3 Introduction* — https://www.w3.org/WAI/standards-guidelines/wcag/wcag3-intro/
- Design Tokens Community Group — https://www.designtokens.org/

**Usability research**
- NN/g, *10 Usability Heuristics* — https://www.nngroup.com/articles/ten-usability-heuristics/
- NN/g, *Response Times: The 3 Important Limits* — https://www.nngroup.com/articles/response-times-3-important-limits/
- Miller, R. B. (1968), *Response time in man-computer conversational transactions*
- NN/g, *Hamburger Menus and Hidden Navigation Hurt UX Metrics* — https://www.nngroup.com/articles/hamburger-menus/
- NN/g, *Sticky Headers* — https://www.nngroup.com/articles/sticky-headers/
- NN/g, *Footers 101* — https://www.nngroup.com/articles/footers/
- NN/g, *Placeholders in Form Fields Are Harmful* — https://www.nngroup.com/articles/form-design-placeholders/
- NN/g, *Progressive Disclosure* — https://www.nngroup.com/articles/progressive-disclosure/
- NN/g, *F-Shaped Pattern of Reading on the Web* — https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/
- Baymard, *Inline Form Validation* — https://baymard.com/blog/inline-form-validation
- Baymard, *Mobile Forms: Avoid Inline Labels* — https://baymard.com/blog/mobile-forms-avoid-inline-labels
- Baymard, *Hover Delay for Drop-Down Menus* — https://baymard.com/blog/dropdown-menu-flickering-issue
- Yablonski, *Laws of UX* — https://lawsofux.com/
- Mathur et al. (2019), *Dark Patterns at Scale* — https://arxiv.org/abs/1907.07032
- Brignull, *Deceptive Patterns* — https://www.deceptive.design/

**Typography research**
- Rello, Pielot & Marcos (2016), *Make It Big!*, CHI '16 — https://doi.org/10.1145/2858036.2858204
- Wallace et al. (2022), *Towards Individuated Reading Experiences*, ACM TOCHI — https://doi.org/10.1145/3502222
- Richardson (2022), *The Legibility of Serif and Sans Serif Typefaces*, Springer — https://doi.org/10.1007/978-3-030-90984-0
- Dyson & Kipping (1998), *The Effects of Line Length and Method of Movement on Patterns of Reading from Screen*, Visible Language
- Dyson & Haselgrove (2001), *The influence of reading speed and line length on the effectiveness of reading from screen*, IJHCS
- Bringhurst, *The Elements of Typographic Style*

**Performance**
- Google, *Web Vitals* — https://web.dev/articles/vitals
- Google, *Defining the Core Web Vitals thresholds* — https://web.dev/articles/defining-core-web-vitals-thresholds

**Platform design systems**
- Apple, *Human Interface Guidelines* — https://developer.apple.com/design/human-interface-guidelines/
- Google, *Material Design 3* — https://m3.material.io/
- Microsoft, *Fluent 2* — https://fluent2.microsoft.design/
