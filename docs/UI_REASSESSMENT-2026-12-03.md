# Layout and UI reassessment (GIG), 2026-12-03

This is a full reassessment of Misutgaru's application shell, navigation and
timeline against the General Interface Guideline (GIG), using the current
Mastodon web layout as the stated design reference. It covers phone portrait,
phone landscape, tablet/laptop and wide desktop.

It is an audit and a target design. No code has been changed by it.

## 1. Verdict

Misutgaru's rendering work is ahead of its layout. The native note island, motion
engine, blur and batching are sophisticated, but the shell around them still
follows upstream Misskey's "everything at once" composition: a 14-item sidebar,
an icon-only feed switcher, a widget column, a permanent banner, a tip card and
stacked toasts all compete with the timeline. The reference works because it
does the opposite: one readable column, labelled navigation, one obvious primary
action, and nothing else asking for attention.

Five problems are rule failures, not taste:

| # | Problem | GIG rule | Where |
|---|---|---|---|
| F1 | Renote, react, clip and "more" on a note cannot be activated by keyboard | A11Y-02 (MUST) | `components/MkNote.parts.mun` `FooterButton` |
| F2 | Most icon-only controls have no accessible name | ICON-04, A11Y-01 (MUST) | note footer, navbar top/bottom buttons |
| F3 | In phone landscape the rail's bottom block covers its navigation items | LAYOUT-06 (MUST) | `ui/_common_/navbar.vue` |
| F4 | Toasts stack on top of each other, the content and the open drawer | LAYOUT-06 (MUST), OVERLAY-06, CARD-05 | `ui/_common_/common.vue` notices |
| F5 | No `main`/`nav` landmarks, no page heading, notes are not articles | A11Y-01 (MUST) | shell and note island |

The design recommendation is a Mastodon-like **single reading column of 600 px**
with a **labelled left sidebar** on desktop, a **bottom tab bar** on phones, and
the widget column made opt-in.

## 2. Method and scope

- Live instance: `pub.k-y.moe`, signed in, dark theme, Korean locale, the
  production build of `91ae6a8e67`.
- Viewports: 1440x900 (wide desktop), 1024x768 (laptop/tablet landscape),
  844x390 (phone landscape), 390x844 (phone portrait). Mobile emulation used a
  touch user agent.
- Measurements came from the rendered DOM (bounding boxes, computed font sizes,
  accessible names, colours), not from screenshots.
- Rules were read from the GIG references for layout (11), navigation (12),
  hierarchy (10), cards (07), consistency (09), visual (05), icons (06),
  overlays (15) and accessibility (17, Appendix B).
- Not run: screen reader, 200% text zoom, 320 px reflow, keyboard focus-visible
  traversal through the whole shell, light themes, deck/zen/visitor UIs, and
  pages other than the home timeline. See section 9.

## 3. What the reference does, and what to keep

The reference screenshot is useful for its structure, not its colours:

1. **One content column of about 600 px**, framed as a single rounded surface on a
   quiet background. Line length stays readable at any window width.
2. **A centred column title** ("홈") with one settings control. The page always
   says where you are.
3. **A labelled sidebar**: brand, a compact row of the five most frequent
   destinations (home, search, conversations, notifications with count,
   account), then one dominant "새 게시물" button, then labelled secondary
   destinations, then user-owned collections (custom feeds, followed hashtags)
   as collapsible groups, then footer links.
4. **Posts as a two-line identity** (display name / full handle), body text at
   about 16 px, a media grid with uniform gaps and corners, and an action row
   with counts beside icons, primary actions left and secondary actions right.
5. **No ambient widgets.** Calendar, trends and notification feeds are
   destinations, not decoration.

Keep these Misutgaru strengths. They are better than the reference:

- The sliding active pill in the sidebar and its reduced-motion fallback.
- Reaction support, instance tickers, MFM and the native note island's
  performance.
- The mobile header's `aria-pressed` source buttons, 44x44 targets and
  `aria-label`s (`components/global/MkPageHeader.vue`). This is the pattern the
  rest of the shell should follow.
- Text contrast for primary text is high (10–12:1 measured).

## 4. Measured baseline

| Measure | Phone 390 | Phone landscape 844x390 | Laptop 1024 | Desktop 1440 | Reference |
|---|---|---|---|---|---|
| Navigation | header strip + drawer | 80 px icon rail | 80 px icon rail | 250 px labelled sidebar | ~285 px labelled sidebar |
| Content column | 366 px | ~740 px | 800 px | 792 px (of 840) | ~600 px |
| Right column | none | none | none | 350 px widgets | none |
| Note body text | **12.6 px** | 14.7 px | 14.7 px | 14.7 px | ~16 px |
| Sidebar label text | 12.6 px (drawer) | — | — | 12.6 px | ~16 px |
| Banner text | 11.9 px | 11.9 px | 11.9 px | 11.9 px | none |
| Avatar | 46 px | 58 px | 58 px | 58 px | ~46 px |
| Note action targets | 32x32, no gap | 35x35 | 35x35 | 35x35 | ~40 px |
| Feed switcher | icons, 44x44, active labelled | icons 38x50 | icons 38x50 | icons 38x50, no labels | labelled sidebar items |
| Permanent chrome above content | 24 banner + 53 header | 24 + 51 (19% of height) | 24 + 51 | 24 + 51 | ~100 header |

Breakpoints in code: phone at `<= 500` px (`ui/universal.vue`), icon rail at
`<= 1279` px (`navbar.vue`), widget column at `>= 1100` px decided once at load
(`universal.vue` `showWidgetsSide`) and hidden by CSS below 1090 px.

## 5. Findings

Severity: **Critical** fails a MUST and blocks a task or user group; **High**
fails a MUST or seriously harms the main task; **Medium** is a SHOULD with clear
user cost; **Low** is polish.

### 5.1 Accessibility and interaction

**F1 — Note actions ignore the keyboard. Critical. A11Y-02.**
`FooterButton` runs `onPress` on `mousedown` and only `onActivate` on `click`.
Renote, react, clip and the menu pass only `onPress`, so Enter and Space (which
fire `click`) do nothing. Verified live: a `click` on the focused renote button
opened nothing; a `mousedown` opened the 리노트/인용 menu.
Fix: call the same handler from `click` when it was not already handled by the
pointer path (or move to `click` and keep the press animation on
`pointerdown`). Anchor the menu to the button in both cases.

**F2 — Icon-only controls without names. High. ICON-04, A11Y-01.**
- Note footer: only "자세히" has `aria-label`; reply, renote, react, clip and
  "more" are announced as unnamed buttons. `FooterButton` already accepts
  `label`; pass `ts.reply`, `ts.renote`, `ts.reaction`/`ts.like`, `ts.clip`,
  `ts.more`, and expose counts as part of the name ("답글 3").
- Navbar: the instance icon button, realtime toggle, widget button and the two
  edge sub-buttons rely on `v-tooltip` only. Add `aria-label`, and
  `aria-pressed` on the realtime toggle.

**F5 — Missing structure. High. A11Y-01.**
There is no `main` or `nav` landmark and no heading naming the page; on desktop
the header has no visible title at all. Notes are `div`s, while URL previews
inside them each produce a `header` and an `h1`, so the heading outline is ten
link-card titles. Fix: `nav` around the sidebar, `main` around the router view,
a (visually present on desktop) `h1` page title in the page header,
`role="feed"` on the timeline with each note an `article` labelled by its author,
and demote URL preview titles to non-heading text.

**Targets. Medium. A11Y-04, ICON-05.**
All measured targets pass the WCAG AA 24 px minimum. On phones the note actions
are 32x32 with zero spacing, below Apple's 44 pt and Android's 48 dp touch
guidance. Give the row 44 px tall hit areas with the glyph unchanged.

**Remote handle contrast. Medium. VISUAL-03.**
The remote host part of `@user@host` is rendered at 50% opacity, an estimated
4.0:1 on the dark background at 13–15 px, below 4.5:1. Use a muted token that
reaches 4.5:1 instead of opacity.

### 5.2 Layout

**F3 — Rail overlap in phone landscape. High. LAYOUT-06, LAYOUT-01.**
At 844x390 the rail's bottom block (widgets, realtime, post, account) is 234 px
of a 390 px height, drawn over the scrolling item list. Items from 알림 to 메시지
sit underneath it with only a blur. Fix: below about 500 px of height, collapse
the bottom block into the account button's menu and keep only the post button,
or switch phone landscape to the phone layout (bottom bar).

**F4 — Notices obscure content and navigation. High. LAYOUT-06, OVERLAY-06, CARD-05.**
On first load two fixed panels ("Misskey가 마음에 드시나요?" and "네스트에 대하여")
stack at the bottom; on a phone they cover 216 of 844 px, in landscape half the
screen, and they render above the open drawer. Fix: one notice at a time, queued;
render it inline at the top of the timeline (like the tip card) rather than
floating; never above a modal drawer.

**L1 — The reading column is too wide on desktop and laptop. Medium. LAYOUT-02.**
The timeline is capped at 800 px. At 14.7 px that is well over 100 characters a
line for Latin text and puts the action row far from the avatar. The extra width
goes to images that become very tall and to a widget column. Fix: a 600 px
column (`--MI_SPACER-w` for timelines) with media capped by aspect ratio.

**L2 — Widgets fill space instead of serving a task. Medium. LAYOUT-02, HIER-01.**
At 1440 px the right column shows a calendar, a second notification list and
trends: 350 px of competing content, and notifications duplicated beside the
notifications destination. Fix: make the widget column opt-in (off by default),
shown only at `>= 1440` px; reflow its width into centring the main column.

**L3 — Breakpoints are fixed at load. Medium. LAYOUT-01.**
`showWidgetsSide` is a constant read from `window.innerWidth` at startup, and
`isMobile`/`forceIconOnly` use their own `resize` listeners with different
thresholds (500, 1090, 1100, 1279). Fix: one breakpoint module with
`matchMedia` listeners and named tiers (section 6).

**L4 — Vertical budget. Medium. LAYOUT-06, HIER-01.**
The "설정 백업이 발견되었습니다" restore strip stays on every page until acted
on, plus the 51 px header, plus the tip card. Fix: show the restore prompt once
as a notice (F4 queue) with a settings entry for later.

### 5.3 Navigation

**N1 — The sidebar mixes destinations, actions and settings. Medium. NAV-01, NAV-02.**
At 1440 px it shows 14 equally weighted items (타임라인 … 설정), a realtime
toggle beside the logo, a widget button, "UI 전환", "더 보기!" and two SVG edge
tabs. "UI 전환" and the realtime toggle are actions or preferences, not places.
Fix, following the reference:

1. Brand row (instance icon and name; menu on click).
2. Primary row or list: 홈, 알림 (count), 검색, 메시지, 프로필.
3. One primary button: 노트 작성, full width, the only accent-filled element.
4. Secondary destinations, labelled: 둘러보기, 채널, 클립, 드라이브, 공지사항.
5. User collections, collapsible: 리스트, 안테나, 팔로우한 해시태그.
6. Bottom: 설정, 제어판 (for moderators), "더 보기", account.

Move realtime mode and UI switching to settings or the account menu.
Labels at 15 px.

**N2 — The desktop feed switcher is an unexplained icon strip. Medium. NAV-02, INTUIT-02.**
Home, local, social, global, lists, antennas and channels appear as seven 38 px
icons centred in the header, unlabelled except by tooltip, with only a thin
underline for selection. Fix: show the page title (e.g. "홈 타임라인") in the
header with the feed choice as a labelled segmented control or a dropdown, as
on mobile, where the selected source already shows its label.

**N3 — Phones hide primary destinations. Medium. NAV-03, CONSIST-04.**
The phone header combines a hamburger, four feed sources, an options button,
notifications and widgets. Search, messages and profile are only reachable
through the drawer. Fix: a bottom tab bar (홈, 검색, 알림, 메시지, 프로필), with
the composer as a floating button above it, and the header reduced to the
column title and feed choice. This is the compact form of the desktop primary
row (N1), which keeps the destinations' meaning across layouts.

**N4 — Edge sub-buttons. Low. INTUIT-01, ICON-05.**
The "menu edit" and "collapse" controls are organic SVG tabs on the sidebar's
edge with 24x42 targets and no names. Replace them with ordinary labelled
buttons at the sidebar's bottom, or a single "collapse sidebar" control.

### 5.4 Hierarchy and typography

**T1 — The type scale shrinks where it should grow. High. HIER-02.**
The root is 14 px and the note island multiplies by 0.9 below 500 px, so phone
body text is 12.6 px; the sidebar labels are 12.6 px and the banner 11.9 px.
Phones are read at arm's length; the reference uses about 16 px for post text.
Fix: root 15 px (the existing `f-1` step), post body 1.0–1.07 em at every
width, never below 15 px; supporting text 13 px minimum.

**T2 — Note identity is one crowded line. Medium. HIER-05.**
Display name, badges, `@user@host` and time share one line and truncate the
host on phones (`@admin@gameguard.m…`). Fix: name and time on line 1, full
handle on line 2, as in the reference. Avatar 46 px at every width.

**T3 — Too many accents. Medium. HIER-01, VISUAL-04.**
Gradient instance-ticker bars under each name, the accent post button, the
tip card, the toasts and the widget column all draw the eye before the post
text. Fix: thin tickers (icon + host, no full-width gradient), keep the accent
for the primary action and selection only.

### 5.5 Surfaces and visual system

- **CARD-01.** Notes are correctly flat rows with hairline separators. Keep that.
  Put the column itself on one surface (rounded on desktop, edge-to-edge on
  phones) as the reference does, instead of floating the tip card and widgets as
  separate cards.
- **VISUAL-05.** Corners are mostly consistent (pills for navigation and the post
  button, 12 px for cards). Media grids should share one radius and one gap.
- **VISUAL-08.** Only the dark theme was inspected; check the same layout in the
  default light theme before shipping.

## 6. Target layout

> Superseded by [UI_DIRECTION-2026-12-03.md](UI_DIRECTION-2026-12-03.md), which
> derives the target from Misutgaru's own tasks and its five page hosts instead
> of the reference product's window grid. The findings above still stand.

Named tiers, chosen from content pressure (LAYOUT-01). Width is the content
container, not the device; input type is detected separately.

| Tier | Width | Navigation | Column | Extras |
|---|---|---|---|---|
| Compact | `< 600` | bottom tab bar + header | full width, 16 px padding | composer FAB above the tab bar |
| Compact landscape | height `< 500` | bottom tab bar, or rail with a fixed-height, non-overlapping footer | full width up to 600 | notices inline only |
| Medium | `600–1023` | 72 px icon rail with tooltips **and** names | 600 px centred | — |
| Expanded | `1024–1439` | 260 px labelled sidebar | 600 px | — |
| Wide | `>= 1440` | 260 px labelled sidebar | 600 px | optional widget column (opt-in) |

Desktop (Expanded/Wide):

```
┌────────────── sidebar 260 ──────────────┐ ┌─────────── column 600 ───────────┐
│ ▣ 네스트                                │ │            홈 타임라인        ⚙  │
│ [홈] [검색] [메시지] [알림 40] [◉]      │ │  [홈 | 로컬 | 소셜 | 글로벌 ▾]    │
│ ( ✎  노트 작성 )   ← only accent fill   │ ├──────────────────────────────────┤
│ ◎ 둘러보기                              │ │ ◉ 이름              · 1분 전     │
│ ▢ 채널   ⌘ 클립   ☁ 드라이브   📣 공지   │ │   @user@host                     │
│ ── 리스트 ▾ ── 안테나 ▾ ── 해시태그 ▾ ── │ │   post text at 15–16 px          │
│ ⚙ 설정   ▦ 제어판   ⋯ 더 보기            │ │   [ media grid, one radius ]     │
│ ◉ @example_user                       ⋯     │ │   ↩ 3  ⟳ 1  ＋ 5        ⎘  🔖  ⋯ │
└─────────────────────────────────────────┘ └──────────────────────────────────┘
```

Phone portrait:

```
┌──────────── 390 ────────────┐
│  홈 타임라인 ▾          ⚙   │  header: title + feed choice
├─────────────────────────────┤
│ ◉ 이름            · 1분 전  │
│   @user@host                │
│   post text 15–16 px        │
│   ↩ 3    ⟳ 1    ＋ 5    ⋯   │  44 px targets, spread
├─────────────────────────────┤
│                        (✎)  │  FAB above the bar, content padded
├─────────────────────────────┤
│  홈   검색   알림   메시지  ◉ │  bottom tab bar + safe-area inset
└─────────────────────────────┘
```

Tokens to introduce (in `packages/misutgaru-core` or the theme, not per
component): `--MI-column-w: 600px`, `--MI-sidebar-w: 260px`, a type scale of
13 / 15 / 16 / 20 px, and an `--MI-fg-muted` that reaches 4.5:1 on every
built-in theme.

## 7. Roadmap

Ordered by user impact and risk. Each step is independently shippable.

1. **Fix the MUST failures** (F1, F2, F5 names/landmarks): `MkNote.parts.mun`
   `FooterButton`, `MkNote.mun` footer labels, `navbar.vue` buttons,
   `universal.vue` landmarks, page header `h1`. Small diffs, no visual change.
2. **Notice queue** (F4, L4): one inline notice at a time in `common.vue`;
   restore prompt joins the queue.
3. **Type scale** (T1): root 15 px, remove the 0.9 em note shrink in
   `metrics()`, raise sidebar and banner text.
4. **Reading column** (L1, T2): 600 px timeline column, two-line note identity,
   46 px avatar, media aspect caps.
5. **Breakpoint module** (L3, F3): one `matchMedia`-driven tier source used by
   `universal.vue`, `navbar.vue` and `MkPageHeader.vue`; fix the landscape rail.
6. **Sidebar restructure** (N1, N4): grouped, labelled; realtime and UI switch
   moved to settings; edge tabs replaced. Keep `prefer.r.menu` customisation,
   mapping existing items into the new groups.
7. **Feed switcher** (N2): labelled segmented control or dropdown with the page
   title on desktop.
8. **Phone bottom tab bar** (N3): new compact navigation, header reduced.
9. **Widgets opt-in** (L2): default off; Wide tier only.

Constraints: the shell stays Vue 3 with native Mün islands (no Mün graphs
through Vue); prefer upstream-shaped Vue components; new strings go only in
`locales/ja-JP.yml`; deck, zen and visitor UIs need their own pass.

## 8. Rule map

| Rule | Level | Result | Finding |
|---|---|---|---|
| A11Y-01 Structure and semantics | MUST | FAIL | F2, F5 |
| A11Y-02 Keyboard operation | MUST | FAIL | F1 |
| ICON-04 Icon-only names | MUST | FAIL | F2 |
| LAYOUT-06 Persistent/floating surfaces | MUST | FAIL | F3, F4 |
| CARD-05 Layer consistency | MUST | FAIL | F4 (toasts above the drawer) |
| A11Y-04 Target size (AA 24 px) | MUST | PASS | all measured targets ≥ 32 px |
| NAV-01 Location and destinations | MUST | PARTIAL | sidebar selection clear; desktop has no page title; actions mixed with destinations |
| NAV-03 Responsive navigation meaning | MUST | PARTIAL | drawer keeps labels; phone hides primary destinations behind it |
| LAYOUT-01 Breakpoints from content | SHOULD | FAIL | L3 |
| LAYOUT-02 Reading width | SHOULD | FAIL | L1, L2 |
| NAV-02 Navigation structure | SHOULD | FAIL | N1, N2 |
| HIER-01 Primary emphasis | SHOULD | FAIL | T3, L2 |
| HIER-02 Relational typography | SHOULD | FAIL | T1 |
| OVERLAY-06 Overlay stacks | SHOULD | FAIL | F4 |
| VISUAL-03 Distinguishable content | SHOULD | FAIL (estimated) | remote host contrast |
| CARD-01 Flat first | SHOULD | PASS | notes are flat rows |
| VISUAL-05 Corner system | SHOULD | PASS | |
| MOTION-02 Reduced motion | MUST | PASS (code) | sidebar pill has a reduced-motion path |

## 9. Not run

- Screen reader pass (VoiceOver) over the timeline and sidebar.
- Keyboard focus-visible traversal of the whole shell (focus was only set
  programmatically on one button).
- 200% text zoom and 320 px reflow (A11Y-05, LAYOUT-03).
- Software keyboard with the composer on a phone (LAYOUT-04).
- Light themes, deck/zen/visitor UIs, settings, notifications, profile and note
  detail pages.
- Long-language fixtures (I18N-01).
