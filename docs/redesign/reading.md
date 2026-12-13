# Redesign: reading and responding (worker `reading`)

Status: decision record written before build; "What shipped", the GIG table and
open questions are filled in after verification.

## Task statement (HUMAN-01)

A person opens Misutgaru to catch up on what people they follow said, and to
answer some of it. The screen must let them **read the next note without
losing their place**, **tell who said it and from where at a glance**, and
**respond (react first, reply second) in one step**, by pointer, touch,
keyboard or screen reader, at any width from 320px.

User tasks:

1. Read down the home timeline while new notes arrive, without the note under
   the eyes moving (LAYOUT-08).
2. Come back after a while, pull in the new notes, and know where the
   already-read part starts.
3. Scan who wrote a note and which server it is from, without the server label
   competing with the text.
4. React to a note (the cheapest Misskey response), see what others reacted
   with, and see whether "my" reaction is set without relying on colour.
5. Reach the end of the history and know it is the end (not a stalled load).

## Candidates

Probability = rough chance a typical engineer proposes it for this brief.

| # | Candidate | P | Source | Verdict |
|---|-----------|---|--------|---------|
| 1 | Bigger avatar, tighter line-height, "N new notes" pill, Mastodon-style icon row | 85% | Mastodon 4/5, Twitter | Discarded: the pill already exists; the rest moves sizes without fixing order of emphasis. |
| 2 | Unread badge in the tab title / favicon plus auto-scroll to the newest note | 45% | Slack, Gmail tab titles | Discarded: auto-scroll violates LAYOUT-08; the badge is shell-owned. |
| 3 | Server-persisted read position (sync last-read note across devices) | 20% | Tweetbot/Reeder timeline sync | Discarded for now: needs backend + per-timeline state; "seen" is unclear on streaming lists. Logged as an open question. |
| 4 | **Tide line**: a quiet, non-persistent boundary between notes that arrived while you were away and notes you had already been shown, placed when the held queue is released | 12% | E-reader "furthest page read", mail-client unread separators, the tide line in a bath | **Picked.** |
| 5 | Read notes "settle": notes scrolled past lose contrast | 10% | Mail clients greying read mail | Rejected: lowers text contrast (VISUAL-02 / 4.5:1), hurts re-reading and screenshots, costs an observer per note. |
| 6 | **Editorial note**: body set as the largest type (T1 ≥15px), byline as a two-line kicker (name + time, then handle + server "dateline"), server shown as a newspaper-style dateline instead of a gradient ticker | 8% | Newspaper datelines and print bylines | **Picked.** |
| 7 | **Reaction-first action row**: the reaction summary sits directly above the row and the react button leads it; "details" (navigation, not a response) moves to the trailing group | 15% | Misskey's own richness (reactions), Slack message hover bar where emoji leads | **Picked.** |
| 8 | Own reaction marked by shape (check glyph + heavier ring + bold count) and named per button | 25% | Toggle chips in Material / GitHub reaction pills | Picked as the routine part of 7. |

The first ideas that came to mind (1–3) were discarded; none clearly wins.

## Picks and reasons

- **Tide line (4).** LAYOUT-08 is already honoured by the existing queue: when
  the reader is not at the top, new notes are held behind the sticky button.
  What is missing is the *other half* of the e-reader idea — after releasing,
  where did I stop? The boundary is computed from the existing queue only:
  at the moment the queue is released, the current top note id becomes the
  mark. Rows render a separator above that note: "Above this line: N new".
  It is not persisted, so "seen" means exactly "was in the list before you
  pulled the new ones in" — no guess about eyes on pixels.
- **Editorial note (6).** UI_DIRECTION D4 orders emphasis body > author >
  reaction summary > action row. Today the name is bold 1.04em and the body
  inherits ~14px, so the author line out-shouts the text. The body becomes
  T1 (`max(15px, 1.0715em)`, leading 1.6), name T2 (1em, 650), meta T3
  (`max(12px, .857em)`). Line 1 is name + time; line 2 is the handle and the
  server dateline (favicon + name, a 6px colour swatch as decoration only).
  The gradient ticker with stroked text goes away.
- **Reaction-first row (7, 8).** React leads the row and is the only action
  with a resting surface; reply, renote follow; details, clip, menu trail.
  Reaction pills get an accessible name (emoji name + count), and the reacted
  pill shows a check glyph and a 2px ring in addition to the accent tint.

## Risks and smallest tests

| Pick | Main risk | Smallest test |
|------|-----------|---------------|
| Tide line | Fast global timelines release often, so the line jumps and becomes noise; long lists pay a cost to find the mark | Mark only on *queue release* (never on live prepends at the top); the row lookup is one id comparison inside the existing `rows` computed. Test by releasing a queue twice in the hybrid integration suite. |
| Editorial note | Bigger body + two-line byline make notes taller; dense-timeline users scroll more | Compare note heights at 320/740/1280 in screenshots; the second line only holds what was already on line 1 (handle) plus the ticker it replaces. |
| Reaction-first row | Muscle memory: upstream order is reply, renote, react | Order only; every action keeps its icon, label and shortcut. Revert is one block. |

Safe option, one line: keep the current layout, raise body to 15px, swap the
ticker for plain grey text, and leave the "N new notes" pill as the only
arrival cue.

## Motion

No new durations or easings. The static state carries all meaning. Requests
(if any) are appended to `docs/redesign/MOTION_REQUESTS.md`.

## What shipped

| Commit | What |
|--------|------|
| 404ebf9269 | MkMediaImage / MkMediaVideo menu and hide buttons and the WidgetRss configure button are named (`aria-label` + `title`, icon `aria-hidden`). |
| a3c1929041 | Note: two-line byline (`Byline`, `Handle`, `Stamp`, `HostLabel` in `MkNote.mun`) replaces the bold header and gradient ticker; body T1 `max(15px, 1.0715em)`/1.6, name T2 650, meta T3 `max(12px, .857em)`. Action row: react first and raised (`data-primary`), then reply, renote; details, clip, menu trail. Reaction pills are named "emoji count", keep `aria-pressed`, and the own reaction adds a check glyph and a 2px ring. Timeline: tide line (`TideLine`, `role="separator"` with a label), a polite status region for held notes, and an end-of-history line. |
| 82a4e51006 (compose worker's commit) | Carried this area's `_reading.tideLine` / `_reading.newNotesWaiting` keys, the regenerated locale types and the tide-line assertions in `test/hybrid/integration.mjs`. The shared files were dirty with both workers' hunks; that commit took them whole. |
| 85bd31f9b5 | Dateline wraps instead of squeezing the server name away at 320px/200%; the tide rule is drawn in full ink to reach 3:1. |

How the tide line works: `MkStreamingNotesTimeline.vue` keeps `tideMark`
(a note id, session only). `releaseHeld()` records the current top note
*only when held notes are actually released* (`queuedAheadItemsCount > 0`),
then calls `paginator.releaseQueue()`. Rows carry `mark: { newer, label }`
on that note; `reloadTimeline` clears it.

## GIG check table

Screenshots: a scratch fixture mounting the real `timeline` and `MkNote`
islands with the stock `_light` / `_dark` theme variables at 320/740/1280 px
and 14px/28px root text (12 shots, 0 page errors, 0 horizontal overflow).
Emoji images are stubbed in the fixture, so the broken-image marks beside
emoji in those shots are fixture artefacts.

| Check | Result | Evidence |
|-------|--------|----------|
| Hierarchy: body > author > reactions > actions | PASS | Screenshots at 740/1280 light and dark: body is the largest type; name 650 at 1em; meta and stamp in T3 ink. |
| Type scale T1–T3, body ≥15px | PASS | `.prose max(15px, 1.0715em)`, `.byline max(14px, 1em)`, `.meta max(12px, .857em)` in `MkNote.module.scss`. |
| 320 / 740 / 1280, 200% text | PASS | 12 screenshots; no horizontal overflow (`scrollWidth > innerWidth` false). At 320/200% the dateline wraps and the server name stays readable (fixed in 85bd31f9b5). |
| Light and dark | PASS | Same fixture with `_light` and `_dark` variables. |
| Contrast, meta text (`--ink` on `--paper`) ≥4.5:1 | PASS | Computed: `_light` 5.64, `_dark` 10.61, `l-light` 5.16, `d-dark` 6.48. |
| Contrast, tide rule ≥3:1 | PASS (after fix) | 45% ink measured 1.87–2.98; full ink equals the text ratios above. |
| Own reaction not by colour alone | PASS | Check glyph plus 2px ring plus `aria-pressed`; forced-colours maps the glyph to `Highlight`. |
| Every action named and keyboard-operable | PASS | `test:hybrid` "narrow native timeline…": Enter/Space/tap activate renote, clip and menu once; the first action-row button is react (`Like (1)`). |
| 44px touch targets | PASS | Same test: all 6 action-row buttons are ≥44×44 at 320px with 200% text; reaction pills get 44px under `pointer: coarse`. |
| New-note arrival for screen readers | PASS | Same test: `role="status"` reads the waiting text while notes are held and empties after release; the tide line is a named `separator`. |
| End of list stated | PASS | Same test: the end-of-history text appears when `ended`. |
| Media / widget a11y FAILs | PASS | 404ebf9269. |
| `test:hybrid` Chromium | PASS for this area; 2 others FAIL | The timeline test passes. "shared navigation, controlled switches…" and "Mün navigation…" time out on shell and controls fixtures this area does not touch (other workers' in-flight work at run time). |
| `test:hybrid` WebKit | PASS for this area; 3 others FAIL | Timeline test passes; the same two plus the forms test time out. |
| typecheck, build, SPDX, targeted ESLint | PASS | `pnpm --filter frontend typecheck` and `build` clean; `check-spdx` OK; ESLint 0 errors (warnings pre-existing). |
| Reduced motion | PASS by construction | No motion added; tide line, status and end line are static. Not emulated in a browser. |
| Transparency (reduced transparency) | NOT RUN | No translucent surfaces added. |
| Real screen reader (VoiceOver) pass | NOT RUN | Only roles and names were asserted in Playwright. |
| Tide-line host logic (release twice) | NOT RUN as a test | The integration test feeds a mark directly; `releaseHeld()` in the Vue host is covered only by typecheck and reading. |
| Note detail, notifications list | NOT RUN | Not reached; see open questions. |

## Open questions

- **Read position across sessions.** The tide line is session-only by
  design. A server-persisted mark (candidate 3) would need an API; worth it
  only if people ask "where was I yesterday".
- **Fast timelines.** On global timelines the mark moves on every release.
  If that reads as noise, keep the first mark of the session instead of the
  latest.
- **`fetchOlder` failure** has no inline error state in the native timeline
  yet; only the end-of-history state was added.
- **Note detail and notifications** were not reworked here. The Vue
  `MkReactionsViewer.reaction.vue` on note detail still lacks the check glyph
  and the "emoji count" name the native pill has.
- **Dateline wrap at 320/200%:** the wrapped line starts with "·". Hiding
  the separator when it wraps needs a container query or a layout read.
