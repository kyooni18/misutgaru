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

(filled after build)

## GIG check table

(filled after verification)

## Open questions

(filled after verification)
