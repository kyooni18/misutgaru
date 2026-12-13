# Misutgaru visual language: minimal, gothic

Owner direction (2026-12-14): "minimal, gothic; the logo is the key". The logo
is `packages/frontend/src/ui/_common_/barley.svg` (sun, three hills, field lines,
barley ears). "Gothic" is meant in the Korean/Japanese sense (고딕 / ゴシック): a
plain, even-weight sans-serif. Not blackletter, not dark-fantasy.

This file is the source of truth for look. The structure, accessibility and
behaviour work of rounds 1 and 2 stays; this restyles it. If a rule here
conflicts with a GIG rule, GIG wins and you record why.

## What the logo teaches

- Six warm, matte, desaturated values. No pure white, no pure black, no
  saturated colour, no gradient, no shadow, no outline.
- Flat fills with gentle curves; the only line work is hairline strokes.
- Composition: one disc (sun), layered horizons, one vertical accent (ears).
  The logo is the single decorative object on screen. Everything else is plain.

Sampled values: sun `#eda54e`, ear `#a66b31`/`#ac6b29`, far hill `#e5cb90`,
mid hill `#a3ad70`, near hill `#71844f`, field line `#f9e0a3`.

## Tokens (names are fixed; values are the starting point)

Implement as theme props (`packages/frontend-shared/themes`, new
`l-misutgaru.json5` and `d-misutgaru.json5`, made the defaults) and as CSS
custom properties where Mün styles need them. One place defines them. Verify
every text pair for contrast (WCAG 4.5:1 body, 3:1 large text and UI edges);
adjust the VALUE, never the rule, and record the final numbers.

| Token | Light | Dark | Use |
|---|---|---|---|
| paper | `#faf5e8` | `#1f1a13` | page background |
| paper-2 | `#f1e8d0` | `#2a231a` | recessed: current place, inputs, code |
| ink | `#2e2418` | `#efe6d0` | text, icons, rules that must read |
| ink-2 | `#6b5a45` | `#b8a98e` | secondary text (meta), still >= 4.5:1 |
| rule | ink at 18% | ink at 22% | hairlines (1px) |
| rule-strong | ink at 60% | ink at 60% | the one rule per view that marks state (tide line, current place, own reaction) |
| sun | `#eda54e` | `#eda54e` | the only accent: focus ring, selection, unread mark, primary action fill (ink text on it) |
| barley | `#8a4f12` | `#e0a25a` | links and accent TEXT (sun fails as text on light paper) |
| sage | `#4d5f33` | `#a3ad70` | success / done |
| brick | `#9c3b22` | `#e08a70` | danger, error |

State is never colour alone: current place keeps the drawn edge and bold label,
own reaction keeps the check and ring, errors keep a word and an icon.

## Type

- One family stack, the existing gothic stack (`Pretendard`, `Apple SD Gothic
  Neo`, `Hiragino Sans`, `Noto Sans KR`, system sans). No serif, no second
  family, no italics for emphasis.
- Two weights: 400 and 700. Replace 500/600 where used.
- Three sizes: title 20px / 700, body 15px / 400 (line-height 1.6, the note
  body stays the largest text on a note), meta 13px / 400 in ink-2. All in rem
  so 200% text reflows.
- No uppercase tracking, no letter-spacing tricks. Numerals tabular where they
  line up (counts, times).
- The round-1 print-style byline becomes a gothic byline: name 700, meta 400,
  same two-line structure.

## Shape and surface

- Radius: 0, or fully round (999px) for avatars, the sun mark and pills. No
  4/6/8/12px mix. Pick per component, state it once, apply everywhere.
- No box-shadow, no gradients, no blur/glass on chrome. Separation is a 1px
  rule or a change to paper-2. Overlays (menu, dialog, popup) are paper with a
  rule-strong 1px edge and a flat scrim in ink at 40%.
- No cards inside cards. A list is rows divided by rules. A group is a heading
  plus rows, not a box.
- Buttons: primary = sun fill, ink text, 0 or 999 radius; secondary = 1px
  ink outline, transparent; quiet = text only in barley. At most one primary
  per view. Minimum target 44px.
- Icons: the existing Tabler line icons at one stroke weight, ink or ink-2. No
  filled/coloured icon sets in chrome.
- Dividers: hairline. The grain divider from the earlier redesign is
  retired in favour of the plain rule unless it reads better in the hybrid
  harness screenshots.

## The one picture

The barley art stays in the sidebar bottom and may appear (as the sun disc and
one horizon line only, drawn in the palette) in empty states and the
welcome/visitor page. It is never repeated as texture. Nothing else is
illustrated.

## Motion

Unchanged. Static states carry meaning; motion requests go to
`docs/redesign/MOTION_REQUESTS.md`. Define no durations or easings.

## Acceptance (applies to every worker)

1. A screenshot of each touched surface at 320 / 740 / 1280, light and dark,
   200% text, greyscale. In greyscale nothing meaningful may disappear.
2. Contrast numbers for the final token pairs (a script, not eyeballing).
3. No leftover `box-shadow`, `linear-gradient`, `backdrop-filter`, mixed radii
   or green accent in files you touched (grep and report).
4. The Misskey-green accent (`#86b300` family) and the "Mi" icon palette do not
   appear in chrome you touched.

## Implementation record · HUMAN-01

| View | User task and available information | Success and cost of error |
| --- | --- | --- |
| Theme and controls | A reader uses text, outlines and labels in either appearance | Read and operate at increased size without confusing a disabled or active state |
| Welcome and visitor navigation | A visitor reads the instance identity and entry links | Choose the intended account flow without entering the wrong server |
| Sidebar, rail, dock, header and tabs | A member follows the current edge, heading and feed name | Switch places and return without losing the active feed |
| Notices, menus and popups | A member reads one notice or a labelled list of choices | Dismiss or act without firing the adjacent action |
| Timeline, note detail, media and reactions | A reader uses author, time, text and checked reactions | Resume at the unread rule and respond to the right person once |
| Search, profiles, notifications and empty lists | A reader compares identities and result rows | Distinguish no results from a failed load and retry without losing context |
| Composer and chat | A writer checks destination, text and attachments | Send once and retain failed work for recovery |
| Settings and forms | A member reads labels, errors and save status | Correct the right field and know when changes persist |
| Dialogs and sheets | A keyboard user reviews a pending action | Confirm or cancel and return to the trigger without accidental loss |
| Drive | A writer uses names and selection marks | Attach the intended file without exposing another |
