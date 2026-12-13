# Redesign: wayfinding and the shell frame (worker `shell`)

Status: decision record written before build. "What shipped", the GIG table and
open questions are filled in after verification.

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

_(filled after build)_

## GIG check table

_(filled after verification)_

## Open questions

_(filled after verification)_
