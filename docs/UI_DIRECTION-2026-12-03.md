# Misutgaru UI direction (GIG), 2026-12-03

This proposes what Misutgaru's layout should be, using the General Interface
Guideline (GIG) and Misutgaru's own tasks rather than copying a reference product.
It follows [UI_REASSESSMENT-2026-12-03.md](UI_REASSESSMENT-2026-12-03.md), whose
findings (F1–F5, L1–L4, N1–N4, T1–T3) still stand. This document replaces that
report's section 6 target, which leaned on Mastodon's layout.

Mastodon 5.0.0 (released 2026-12-02) is cited as a comparison only: what it does
well, and where Misutgaru's needs are different.

No code has been changed by this document.

## 1. Start from the task (HUMAN-01)

> In the universal UI, the user is trying to **follow several streams of notes,
> respond to them quickly and write rich notes**, and success means **they can
> tell which stream they are reading, act on a note without losing their place,
> and reach their own tools without those tools crowding the reading.**

Misskey users have five task groups. Mastodon has the first three in a narrower form.

| # | Task | What is Misskey-specific | Main GIG rules |
|---|---|---|---|
| T-read | Read several feeds | home, local, **social**, global, lists, **antennas**, **channels**: choosing the feed is choosing where you are | NAV-01, NAV-02, LAYOUT-02 |
| T-react | Respond lightly | **emoji reactions** are the main response, more than reply or renote | HIER-01, HIER-05 |
| T-write | Write | MFM, CW, visibility, channel, poll, drive files | LAYOUT-04, OVERLAY-06 |
| T-work | Organise and administer | drive, clips, pages, play, gallery, settings, admin, emoji manager | LAYOUT-02 (grow work areas) |
| T-arrange | Shape their own workspace | menu customisation, widgets, deck, page windows | NAV-02, CONSIST-04 |

The current shell serves T-arrange at the cost of T-read: every customisation
surface is visible all the time. The direction below keeps all five groups, but
gives each its own place.

## 2. The constraint Mastodon does not have

Mastodon renders a page in exactly one place, so it can put the reading width
on a window-level grid (`minmax(nav,1fr) minmax(0,600px) minmax(0,1fr)`).

Misutgaru renders the **same page components in five hosts**:

- the universal shell (`ui/universal.vue`)
- a deck column (`ui/deck/main-column.vue`)
- a page window (`components/MkPageWindow.vue`)
- zen (`ui/zen.vue`)
- visitor (`ui/visitor.vue`)

Each wraps the route in `_pageContainer` (`container-type: size`). So the width
of a page **must not** come from the window or from the shell's grid. If it did,
a timeline opened in a 400 px deck column or a page window would use the wrong
frame.

This is an advantage under LAYOUT-01 ("breakpoints from content pressure"): the
container is the content pressure. The fix is to give the page frame to the page
wrapper and size it from the container. It is not to copy the window grid.

## 3. Direction

### D1. Page roles instead of page widths (LAYOUT-02, LAYOUT-07, LAYOUT-03)

Today each page picks its own width: 133 inline `--MI_SPACER-w` values in 10
sizes from 500 to 1400 px. Replace them with **three roles** declared on
`PageWithHeader`:

| Role | Used by | Frame |
|---|---|---|
| `reading` | timelines, note detail, profile, notifications, search results, channel, antenna, list | `max-inline-size: 40em` (600 px at 15 px), centred in the container |
| `form` | settings sections, account and instance forms, about pages | `45em` |
| `workspace` | drive, admin, emoji manager, job queue, gallery, play, pages editor | fluid; container padding only |

- `PageWithHeader` applies the role's frame to **both** the header and the body.
  That fixes the header spanning the full width while the column under it is
  capped (reassessment root cause 2), so title, tabs and actions line up with
  the content.
- `em` ties the frame to text size, so text zoom (LAYOUT-03) widens it with the
  text instead of squeezing the line.
- `needWideArea` becomes `workspace`; the current `_spacer` stays as the inner
  helper for cards inside a page.
- Below the frame width, the frame fills the container with the existing
  12 / 24 px padding.

### D2. Feeds are places, not a header gadget (NAV-01, NAV-02, HIER-05)

Choosing a feed is the user's main sense of location. Mastodon 5 hides
local/federated behind one link; Misutgaru should do the opposite and make
feeds first-class:

- A **Feeds** group in the sidebar lists the available basic timelines plus the
  lists, antennas and channels the user pinned, with labels. Selection follows
  the content on screen.
- The page header shows the feed's name as the page `h1` (for example 소셜 타임라인).
  Its options (renotes, replies, files only) sit beside it as one options
  button.
- On phones, the header title **is** the feed picker (a labelled menu), which is
  the compact form of the same group (NAV-03, CONSIST-04).
- The seven-icon strip in the desktop header is removed. That fixes N2.

### D3. Separate places, actions and preferences (NAV-01, NAV-02)

The sidebar has three fixed parts. Today's single sticky-over-scroll body
becomes a grid: fixed head, scrolling list, fixed foot. That fixes F3 at its
cause.

1. **Head:** instance identity, then one **노트 작성** button (the only
   accent-filled control).
2. **List** (scrolls): a short fixed core (홈, 알림, 검색/둘러보기, 채팅 when
   enabled), then **Feeds** (D2), then the **user's pinned items** from
   `prefer.r.menu`.
3. **Foot:** account (menu: profile, realtime mode, switch UI, reload, clear
   cache), 설정, 더 보기.

Customisation stays (T-arrange), but it edits only the pinned group. A user can
add drive, clips, pages or play there; they cannot customise away their own
location. Realtime mode, UI switch, widget toggle, reload and cache clear are
actions or preferences, so they leave the destination list. The edge sub-buttons
become one labelled "collapse sidebar" control in the foot (N4).

Collapsed (rail) state: icons **with** short labels under them, not a bare icon
strip (NAV-02).

### D4. In a note, content comes first and reactions are the main response (HIER-01, HIER-05)

Emphasis order inside a note:

1. The body (15 px minimum at every width; T1).
2. The author: display name and time on line 1, handle on line 2 (T2). The
   instance ticker becomes a small host label, not a full-width gradient (T3).
3. The **reaction summary**: the most used reactions with counts on one line,
   with the full list on demand. This is what Misskey shows that Mastodon does
   not, so it gets space before the action row, but at a quieter weight than
   the body.
4. The action row: reply, renote, **react**, more. React is the visually
   primary action, not one icon among five. Every button gets a name and
   keyboard activation (F1, F2) and a 44 px hit area on touch.

### D5. Workspace extras are companions, and they are opt-in (LAYOUT-02, HIER-01, HIER-05)

Widgets are part of Misutgaru's identity, so keep them as a companion pane that
earns its space:

- Shown only when the user turns it on **and** the container has room for the
  reading frame plus the companion without shrinking the frame.
- It never duplicates the current destination. For example, the notifications
  widget is hidden on the notifications page.
- The deck stays the mode for many independent panes, where independent
  scrolling is justified (LAYOUT-05). The universal shell does not try to
  become a deck.

### D6. One tier source; the container decides page layout (LAYOUT-01)

- **Shell tiers** (navigation form) come from one module using `matchMedia` on
  width **and height**:
  - compact: bottom bar
  - rail: labelled rail
  - sidebar: full sidebar

  Short landscape viewports (height below about 500 px) use compact navigation.
- **Page layout** comes only from container queries on `_pageContainer` and the
  D1 frame.
- `deviceKind` is used only for input hints (touch targets, hover), never to
  choose a layout. That removes the "phone in landscape is a tablet" cause of F3.

### D7. One layer scale (CARD-05, OVERLAY-06, LAYOUT-06)

Replace hand-picked z-indexes (1001, 3 900 000, 4 000 000, 2 147 483 646) with
named layers:

`content < sticky < navigation < drawer < popover < modal < toast < system`

Notices (donation, "about this server", restore backup, reload suggestion) go
through one queue and render **inline** at the top of the page frame, one at a
time. Nothing non-modal draws above a modal drawer (F4, L4).

### D8. Motion and material explain relationships (HIER-06, CARD-04, LAYOUT-08)

- Keep the sliding active pill, island motion and their reduced-motion paths.
- Use blur only where a surface actually overlaps scrolling content (sticky
  header, bottom bar). Never use it to soften a collision such as the rail
  overlap.
- When the user has scrolled away from the top, new notes must not move what
  they are reading. Hold them behind an "N new notes" control (LAYOUT-08,
  MUST). Current behaviour was **not verified** in this pass.

## 4. Shape of the result

Desktop, sidebar tier, `reading` role:

```
┌ sidebar ─────────────┐   ┌──────── reading frame 40em ─────────┐   ┌ companion (opt-in) ┐
│ ▣ 네스트              │   │  소셜 타임라인 ▾              ⋯ 옵션 │   │  widgets           │
│ ( ✎ 노트 작성 )       │   ├──────────────────────────────────────┤   │                    │
│ ─────────────────── │   │ ◉ 이름                     · 1분 전  │   │                    │
│ 홈 · 알림 · 둘러보기   │   │   @user@host                         │   │                    │
│ 피드                  │   │   body 15–16px, MFM                  │   │                    │
│   홈 로컬 소셜 글로벌  │   │   😀 12  🎉 4  ＋                    │   │                    │
│   📋 리스트 A          │   │   ↩  ⟳  [반응]  ⋯                    │   │                    │
│   📡 안테나 B          │   ├──────────────────────────────────────┤   │                    │
│ 고정한 항목 (편집 가능) │   │                                      │   │                    │
│ ─────────────────── │   │                                      │   │                    │
│ ◉ 계정 ⋯   ⚙ 설정     │   │                                      │   │                    │
└──────────────────────┘   └──────────────────────────────────────┘   └────────────────────┘
```

Phone, compact tier: the header is the feed picker; the bottom bar has 홈, 알림,
둘러보기, 채팅 (or 검색) and 나; the compose button floats above the bar with
reserved space (LAYOUT-06).

The same timeline in a 400 px deck column or page window uses the same
`reading` frame, filling the container with the 12 px padding. No
window-width rule is involved.

## 5. What Misutgaru keeps, and what it does not take from Mastodon

Keep: reactions, MFM, instance identity (made quieter), menu customisation (as
the pinned group), widgets (as an opt-in companion), deck, page windows, motion,
and blur on overlapping surfaces.

Not taken from Mastodon 5:

- Hiding local and global feeds. Misskey's feeds are its core.
- A window-level grid. It does not fit five page hosts.
- A bottom-docked composer. Misskey's composer carries more options (MFM, CW,
  channel, poll, files) and already opens as a dialog. Whether it should become
  non-modal is an open question that needs task testing (HUMAN-02), not a
  copy.

Taken because the GIG supports it, not because Mastodon has it:

- A reading frame of about 40em (LAYOUT-02).
- A page title as `h1` (NAV-01).
- One primary action in the navigation (HIER-01).
- `matchMedia` tiers (LAYOUT-01).

## 6. Order of work

Each step ships on its own. Steps 1–3 remove the structural causes; the rest
build on them.

1. **Page roles** in `PageWithHeader` (D1). Migrate the 133 inline widths to
   three roles. The header joins the frame.
2. **Tier module and sidebar grid** (D6, D3 structure). Fixes F3 and L3.
3. **Layer scale and notice queue** (D7). Fixes F4 and L4.
4. The reassessment's MUST fixes F1, F2 and F5 can run in parallel with 1–3.
5. **Feeds group and header title** (D2). Fixes N1 and N2.
6. **Note hierarchy and type scale** (D4). Fixes T1–T3.
7. **Compact navigation** for phones and short landscape (D2, D6). Fixes N3.
8. **Widgets as companion** (D5). Fixes L2.

Constraints: the shell stays Vue 3 with native Mün islands; new tokens go in
`packages/misutgaru-core` or the theme; new strings go only in
`locales/ja-JP.yml`; deck, zen and visitor get the D1 frame for free but need
their own navigation pass.

## 7. Checks

| Check | Result |
|---|---|
| HUMAN-01 task statement written and used to rank emphasis | PASS (this document) |
| Page reuse across hosts confirmed in code (`RouterView` → `_pageContainer`, five hosts) | PASS |
| Proposed frames tested at real widths, zoom and in deck/window hosts | NOT RUN |
| New-note insertion and reading position (LAYOUT-08) | NOT RUN |
| Feed-as-place and reaction-first ordering with users (HUMAN-02) | NOT RUN |
| Light themes, RTL, long-language labels | NOT RUN |
