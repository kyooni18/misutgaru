# Redesign: wayfinding and the shell frame (worker `shell`)

Status: built and verified on 2026-12-14 (fixtures, not a signed-in instance;
see the GIG table for what was and was not run).

## Task statement (HUMAN-01)

A person uses Misutgaru to move between the home timeline and the rest of
their account (notifications, drive, settings, lists, pinned places). Wherever
they are, they must **know where they are**, **get back the way they came**
(Back, reload, a shared link) and **reach the same place in the same way** at
any width from 320px, in short landscape, at 200% text, and in every host that
renders a page (universal, deck column, page window, zen, visitor).

User tasks:

1. Leave the timeline for a place (Drive, Settings, a list), then return with
   Back and find the timeline where it was.
2. Say where you are with colour removed: the active place in the sidebar and
   rail, and the page name in the header, at every width.
3. Open a place in a new tab, copy its link, or reload it and land in the same
   place.
4. Reach your own pinned places fast, and change them without being able to
   remove Home, Search or Notifications.
5. Skip the navigation by keyboard, and after following a link land in the new
   page rather than back at the top of the sidebar.

## What the survey found (state on 2026-12-14)

The Dec 3 reassessment is partly out of date. Already shipped: page roles (D1,
about 88 role declarations, frame width set in rem by `PageWithHeader`), and one tier
module (`utility/shell-tier.ts`, L3). The remaining causes:

- **Places are not places (NAV-01, NAV-04).** `os.openDestination()` opens every
  sidebar destination except Home as a page window or bottom sheet over the
  timeline (introduced in e285ecafe3, kept in be0f967e67). The URL never
  changes, so Back moves the main view behind the window, reload drops
  the place, links cannot be copied or opened in a new tab, and the sidebar's
  `aria-current` (computed from the main route) can never mark the place the
  person is looking at. Upstream Misskey navigates.
- **Active place relies on colour.** `aria-current` is an accent tint plus a
  bold label. In greyscale the tint matches the hover tint.
- **"Switch UI" sits among places (N1).** It is an action that reloads the app,
  listed between Announcements and Control panel.
- **Tier duplicates (L3 leftovers).** The sidebar host decides its rail width
  with its own `@media (max-width: 1279px)`. `visitor.vue` reads
  `window.innerWidth` once, and its resize listener only ever grows. `universal.vue`
  has a third threshold (1024) for `ui_temp`.
- **Layers are ad-hoc numbers (D7).** `common.vue` hard-codes 1001, 3900000,
  4000000, 2147483646 and 2147483647, beside `os.claimZIndex` ranges
  (500000–3000000+), with no single statement of the order.
- **Notices stack (D7).** Reload suggestion, preference restore, theme preview
  and announcements can all render above the page at the same time and push
  content down.
- **No landmarks or skip link (NAV, A11Y).** universal, zen and visitor have no
  `main`. After activating a sidebar link, focus stays in the sidebar.

## Candidates

Probability = rough chance a typical engineer proposes it for this brief.

| # | Candidate | P | Source | Verdict |
|---|-----------|---|--------|---------|
| 1 | Implement D3 as written: three-region sidebar (fixed head, scrolling list, fixed foot), keep destinations opening as windows | 60% | The direction doc | Discarded. The regions already exist (masthead / `.links` / `.dock`). Keeping windows leaves the root cause (no URL, no Back, no `aria-current`). |
| 2 | Keep windows, but push a history entry per open window (`?w=/drive`) so Back closes it | 10% | Modal routes in Instagram/Twitter web | Discarded. Several windows, each with its own router and history, map badly onto one history stack. Reload would restore a floating window. The phone bottom sheet becomes a route. |
| 3 | Drop the rail (compact ↔ sidebar only) | 15% | Many web apps | Rejected after measuring. Between 501 and 1279px, a 248px sidebar plus the 40rem reading frame (600px + 48px gutter at 15px root) does not fit at 740px. The 86px rail is what keeps the reading frame whole. The rail earns its place. |
| 4 | **Places as signs.** Sidebar and rail destinations become real links (`<a href>`): a plain click navigates the main view (upstream-shaped), and Cmd/Ctrl/middle-click, copy link and the status-bar preview work because the sign *is* the address. Home's timeline stays alive in the existing `KeepAlive` page cache. | 12% | Library shelf signage (the sign names the shelf, you walk to it); the web's own link model | **Picked.** |
| 5 | **"You are here" by shape, not colour.** The current place gets a recessed well *and* a drawn edge, so in greyscale or forced colours it still differs from hover. In the rail, the label is shown at full weight. | 20% | Mall map "you are here" marker; Apple Music sidebar selection plate | **Picked** (routine half of 4). |
| 6 | **Departure board notices.** One notice row at a time, in priority order (reload suggestion > theme preview > preference restore > announcements). The next one appears when the current one is dismissed or resolved. | 8% | Train-station departure board (one line per departure, the board never grows) | **Picked.** |
| 7 | **Strata.** One named layer scale (`ui/_common_/layers.ts`): content < sticky < shell drawer < popups (`claimZIndex` bands) < toast < blocking wait < system warnings. `common.vue` reads from it. | 25% | Geological strata / CSS-in-JS theme z-scales | **Picked** (low risk). |
| 8 | Pinned "shelf" labelled with the owner's name, separate from fixed places | 8% | Library "staff picks" shelf | Reasoned away. The pins are already a visually separate group: barley-coloured round plates in two columns, its own label and edit button. Fixed places (Home, Search, Notifications) sit outside it and cannot be edited away. Adding the owner's name would duplicate the account button directly above. |
| 9 | Persistent "station board" location strip naming the current place, including open windows | 5% | Departure board | Discarded once 4 shipped. With real places, the header title and `aria-current` already say where you are, and a strip would be a third copy. |

The first three ideas (1–3) were discarded. Candidate 4 clearly wins on the
root cause, and it also restores upstream behaviour (AGENTS.md: keep
upstream-shaped behaviour).

**Safe alternative in one line:** swap `os.openDestination` for
`mainRouter.push` and leave everything else as it is.

## Picks: risk and smallest test

| Pick | Main risk | Smallest test |
|------|-----------|---------------|
| 4 Places as signs | People liked that the timeline "stays in place" under a window, and navigating away might lose the reading position. | Rely on the existing `KeepAlive` page cache. Test: open Drive from the sidebar, press Back, check the timeline component was not re-created. "Open in window" stays one right-click away (page context menu) and Shift-click. Browser fixture: link has `href`, plain click calls `open`, Ctrl-click does not. |
| 5 Shape marker | Adds visual weight to the sidebar. | Greyscale screenshot of the sidebar with hover on one item and `aria-current` on another. They must differ. |
| 6 Departure board | A lower-priority notice (an announcement) is hidden while a higher one waits. | Only the reload suggestion outranks announcements, and it is a one-click action. Test: with two notices pending, only one row renders. |
| 7 Strata | A value drifts from what popups expect. | The numbers keep the current values, so there is no behaviour change. Only the source of truth moves. |

## Out of scope / handed off

- The header (`MkPageHeader.*`) and tabs (`MkTabs.*`) are owned by the
  animation agent's dirty files. Header needs go to `HANDOFF-shell.md`.
- The phone dock (`mobile-post-button.*`) is dirty. Same rule applies.
- Motion: no new durations or easings. Navigation uses the router's existing
  behaviour.

## What shipped

| Commit | Change |
|--------|--------|
| aed79a8142 | This decision record. |
| f2b4fb3134 | **Places as signs + shape marker (picks 4, 5).** Sidebar/rail places render as `<a href>`. A plain click calls `mainRouter.pushByPath`. Shift-click opens a page window. Cmd/Ctrl/Alt/middle-click are left to the browser (new tab, copy link). `aria-current="page"` follows the real path (`getCurrentFullPath` + router `change`), not the route pattern. The current place gets a drawn edge plus recessed well plus bold label. Under forced colours the edge is `Highlight`. "Switch UI" moved out of the places list into the account menu (N1). The rail is chosen by `shellTier` instead of the host's own `@media` (L3). Sidebar and rail widths are in rem with px floors, so 200% text widens them instead of splitting words. The activity preview navigates too. |
| b1732fa114 | **Strata (pick 7).** `ui/_common_/layers.ts` states the order once and publishes `--MI-layer-*`. `common.vue` and `navbar-h.vue` read it, with today's numbers as fallbacks, so stacking is unchanged. |
| ea7e0baef0 | **Departure board (pick 6) + landmarks.** `notice-queue.ts` gives one notice at a time (reload > theme preview > backup restore > announcements) in universal and deck. Universal, deck, zen and visitor wrap the page in `<main id="MI-main">` named after the page. In universal, following a link from outside the page moves focus into the new page. Visitor's narrow/wide split comes from `shellTier` and updates live. Its content no longer adds a full viewport under the narrow header. |
| _(pending, see HANDOFF-shell.md §1)_ | **Skip link.** The first Tab stop in the sidebar (not in the phone drawer), hidden until focused. It focuses `#MI-main` without writing a hash, because Nirax would treat a hash as navigation. It waits on one shared locale key. |

Things that turned out to be already right, so no change was made:

- **구름 keeps its windows.** `gureum.vue` sets `mainRouter.navHook` to open a page
  window for every non-root path. Because the sidebar now navigates, 구름
  still gets windows for free, and the other UIs get real places. Deck's
  `navHook` (`navWindow`, or no main column) is respected the same way.
- **Back returns to the timeline where it was.** `RouterView` keeps pages in
  `KeepAlive` (`numberOfPageCache`), so the timeline is not re-created when you
  leave it.
- **Pinned places cannot remove location.** Home, Search and Notifications are
  outside the editable pin group, and editing keeps at least one pin.

Reasoned away: deck column `z-index: 1000` lines are drag overlays inside a
`contain: strict` column (a local stacking context), not shell chrome.
`universal.vue`'s `innerWidth > 1024` guards `ui_temp`, which nothing writes
any more, so it was left as upstream wrote it.

## GIG check table

Evidence comes from: **probe** is a Playwright fixture that mounts the real
sidebar island with light/dark theme values (run in Chromium and WebKit; not
committed, recipe below). **suite** is `test:hybrid` in Chromium.
**tsc** is `vue-tsc --noEmit` (exit 0, no output). **build** is
`vite build` to a scratch directory (exit 0). **lint** is eslint on the changed
files (clean).

| Check | Result | Evidence |
|-------|--------|----------|
| NAV-01 you are here, without colour | PASS | probe: a greyscale screenshot of hover vs current differs by edge, well and weight. Computed styles: current `border 42% fg`, `font-weight 700`, inset shadow; hover `transparent`, `520`, none. |
| NAV-04 places are addressable (href, new tab, reload) | PASS | probe + suite: link role, `href=/my/drive`, `aria-current=page`. A plain click navigates, Shift opens a window, Ctrl/Meta click is not prevented. |
| NAV Back returns to the timeline in place | NOT RUN | Needs a signed-in instance. It relies on the existing `KeepAlive`, which was not changed. |
| NAV one tier module (L3) | PASS | Sidebar rail and visitor both read `shellTier`. No width `@media` is left in the sidebar host. tsc. |
| NAV places vs actions vs preferences (N1) | PASS | "Switch UI" is in the account menu. `sidebarSheetKeys` no longer lists `ui`. |
| A11Y landmarks | PASS (code) / NOT RUN (live) | One `<main id="MI-main">` in each of universal, deck, zen and visitor (grep shows four, no nesting). Not checked with a screen reader. |
| A11Y skip link | PASS (probe), pending commit | probe Chromium: first Tab stop, visible when focused, Enter focuses `MI-main`, URL unchanged, next Tab reaches page content, link hides again. WebKit: the same with Option-Tab (macOS link focus). |
| A11Y focus after navigation | NOT RUN | The code moves focus to `main` when focus was outside it before a route change. It needs the real router to exercise. |
| A11Y focus ring on places | PASS | probe: `outline-style: solid` on a focused link. |
| LAYOUT 1280 / 740 / 740×400 | PASS | probe screenshots: full sidebar at 1280×800, rail at 740×480 and 740×400, light and dark. |
| LAYOUT 320 phone drawer | PASS | probe: drawer at 320×640 light/dark. `aria-current` holds, and there is no skip link inside the drawer. |
| LAYOUT short landscape (~400px high) | PASS | probe at 740×400: the hero art drops (`max-height: 620px`). With the list scrolled to the end, the last item sits above the Compose dock in both themes. |
| LAYOUT 200% text | PASS | probe: root font 200%. Labels wrap at word boundaries after the rem-width change (before it, "Notific/ations" broke mid-word). |
| VISUAL-02 light and dark | PASS | probe screenshots in both themes at every size above. |
| Layers: one scale | PASS | `layers.ts` + `--MI-layer-*`. Numbers unchanged, so nothing to regress. |
| Notices: one at a time | PASS (code) / NOT RUN (live) | `v-if/v-else-if` chain on `currentNotice`. Each notice's dismiss clears its own flag (`shouldSuggestReload`, `hideRestoreBackupSuggestion`, theme preview end), so the next one appears. Not exercised with real pending notices. |
| Hosts: page window, deck column | NOT RUN | No signed-in instance. Page windows and deck columns keep their own routers and were not changed. |
| RTL | NOT RUN | Skip link and marker use logical properties (`inset-inline-start`). Not rendered RTL. |
| `test:hybrid` (Chromium) | FAIL (not shell) | Three failures, none in shell code. Line 611 is the forms dialog (compose worker, in progress). Line 752 is the timeline "Show replies" switch (reading worker). Line 891 is the phone dock Compose button (dirty `mobile-post-button.*`, HANDOFF §4). The sidebar assertions in the navigation test run before 891 and pass. |
| `test:hybrid` (WebKit) | NOT RUN | The suite picks its browser from `HYBRID_BROWSER`, and this session could not set environment variables. The probe ran in WebKit instead. |
| SPDX | PASS | `check-spdx.mjs`: the only miss was the uncommitted probe. |

Probe recipe (to re-create it): mount `sidebar` from `/src/hybrid/sidebar.ts` in a
vite dev server with `munPlugin` and `vue()` (same config as
`test/hybrid/integration.mjs`). Add a `<main id="MI-main" tabindex="-1">` beside
it, set the theme custom properties on `html`, and drive it with Playwright at
the sizes above.

## Open questions

1. **Should the phone drawer move focus into the page after a link?** Today the
   drawer closes and returns focus itself, and universal deliberately skips the
   move while the drawer is open. If people using a screen reader land on the
   menu button after every place change, it may be better to land in `main`.
2. **Deck's left navbar** has the landmark but not the skip link
   (HANDOFF §6). Should the deck navbar and the sidebar share one Mün view
   instead?
3. **Announcements behind other notices.** Only the reload suggestion, theme
   preview and backup restore outrank them, and all three are one-click. If a
   server announcement is urgent (maintenance), should it jump the queue? That
   would need a severity field on announcements.
4. **Is a title in `main`'s `aria-label` enough** while the page header also
   says it? It may be redundant for screen readers that announce the
   `<h1>`. Check with VoiceOver and NVDA.
