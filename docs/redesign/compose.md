# Redesign decision record: compose (writing, forms, settings, recovery)

Worker slug: `compose`. Date: 2026-12-14. Charter: `misutgaru-redesign-charter.txt`.
Scope: post form, shared form controls, chat room form, settings save
feedback, overlays (MkModal/MkDialog), recovery states. Not owned: shell,
notes/timeline/media, anything dirty at start, motion.

## 1. Task statement (HUMAN-01)

People write here: a note to the timeline, a reply, a chat line, a profile
field. They are often interrupted (a notification, a mis-tap on the backdrop, a
dropped connection) and they type in Japanese, Korean and English through an
IME. The interface's job is to **keep what they gave it, say where it is, and
show only the controls the current piece of writing needs**.

User tasks:

1. **T1 Write and send a note** with optional CW, poll, files, visibility; if
   the send fails, send it again without retyping.
2. **T2 Leave and come back**: close the composer by Escape, backdrop or route
   change and later find the text exactly as left.
3. **T3 Fill a settings field** (name, bio, password) with a password manager or
   IME, know whether it is saved, and back out of an edit.
4. **T4 Answer a confirmation** (delete, reset, block) without the keyboard
   default doing the destructive thing, and return to where they were.
5. **T5 Send a chat message with an attachment**, and remove the attachment
   with the keyboard.

## 2. Candidates

Probability = how likely a typical engineer proposes it for this brief.

| # | Candidate | P | Source / borrowed from | Verdict |
|---|---|---|---|---|
| C1 | aria-labels on everything, error toast on failed send, "Discard changes?" dialog on close | 0.70 | Conventional web | **Safe option**, not default. Toast fails STATUS-02 scope; discard dialog is the trap the lens rejects. |
| C2 | Replace `os.alert` with an inline error banner above the editor | 0.35 | Common pattern | Discarded as stated (banner floats free of the action); folded into C3. |
| C3 | **Status ledger line**: one quiet line inside the composer that always states where the words are — *draft kept*, *sending*, *not sent — Retry* — with the named Retry in place next to the reason | 0.12 | Answering machine (the message is always on the tape and the light says so); Mail's "Draft saved" footer; `git status` | **Picked** |
| C4 | **Close never asks**: Escape/backdrop/route change close immediately; the draft is already on the tape (local draft store) and on reopen the ledger says *restored draft* with a named *Clear* | 0.10 | Answering machine (no "erase?" prompt); Things quick entry | **Picked** (only unuploaded *files* keep the existing confirm, because they cannot be restored) |
| C5 | **Print-form labels**: every field keeps a persistent visible label (CW, hashtags, poll choice N, chat message); placeholder becomes example text only | 0.25 | Paper forms; GIG FORM-01 | **Picked** |
| C6 | One "attachments to this note" tray: CW, poll, hashtags, schedule, files as removable chips in a single row; toolbar buttons only add | 0.15 | Things tags; Mail attachment well | **Deferred**, see §4 |
| C7 | Settings "saved" as a per-field stamp: the Save button turns into a "saved" mark after persistence | 0.10 | Rubber stamp on a ledger | **Partly**: ship the *unsaved* side (visible "not saved" + Escape reverts); the *saved* stamp needs a persistence callback contract (open question) |
| C8 | Command-line history: ↑ in an empty composer recalls the last unsent note | 0.05 | Shell history | Rejected: collides with caret movement and IME candidate navigation. |
| C9 | Make the composer non-modal (docked sheet that survives navigation) | 0.20 | Gmail compose | Deferred: HUMAN-02 needs task evidence; shell owns page frame. |

Overlays (one decision, applied to MkModal/MkDialog):

| # | Candidate | P | Verdict |
|---|---|---|---|
| O1 | Leave focus behaviour to each caller | 0.50 | Rejected: os.confirm from a menu returns focus to `<body>` today. |
| O2 | **Remember the opener**: MkModal records `document.activeElement` at open and returns focus there when no anchor is given; root gets `role="dialog"` + `aria-modal` + a name | 0.25 | **Picked** |
| O3 | **Safe key default**: a `warning` confirm (the delete/reset/block family) focuses Cancel, not OK; backdrop click never cancels an input dialog whose value was edited | 0.10 | Borrowed from hardware: a guarded switch cover — the destructive switch exists but is not under the resting finger. **Picked** |

## 3. Picks, risks, smallest tests

- **C3 ledger + in-place Retry.** Risk: one more line of chrome in a compact
  form. Mitigation: the line renders only when there is something to say
  (restored, failed, unsent-on-close); while typing it stays empty.
  Smallest test: make `notes/create` fail (offline route) → text stays, line
  reads "Not sent: <reason>" with a Retry button, Retry posts. Safe option: C1
  toast.
- **C4 close never asks.** Risk: a user who *wanted* to discard has to press
  Clear on reopen. Mitigation: Clear is named, one press, and Reset stays in
  the overflow menu. Smallest test: type, press Escape, reopen → text present,
  ledger says restored. Safe option: "Discard changes?" dialog.
- **C5 persistent labels.** Risk: vertical space in the 520px dialog at 320px
  width. Mitigation: labels are 0.8em, one line, only on fields that are open.
  Smallest test: accessible name of CW, hashtags and poll choices equals the
  visible label text.
- **O2/O3 overlays.** Risk: callers relying on OK autofocus for `warning`
  dialogs (Enter to confirm). This is intended: Enter must not delete.
  Smallest test: `os.confirm({type:'warning'})` → `document.activeElement` is
  the Cancel button; close → focus is back on the opener.
- **Shared form controls.** `<label for>` + `aria-describedby` for caption;
  native label click replaces the old `@click=focus` div so password managers
  and AT see a real label. MkSelect's focusable container becomes a named
  `combobox`-like button (`aria-haspopup="listbox"`, `aria-expanded`).

## 4. Deferred / open questions

- **C6 attachment tray.** Footer already discloses CW/poll/hashtags on demand
  with `aria-pressed` toggles; a tray changes the footer grid, which is also a
  `motion` target for the animation worker. Smallest test when picked up: a
  read-only chip row above the footer listing active attachments, each chip a
  named button that focuses its field.
- **Saved stamp for settings (C7).** `MkInput` cannot know when the parent's
  `os.apiWithDialog` persisted. Needs `saveState: 'idle'|'saving'|'saved'|'failed'`
  prop driven by the caller. The existing success overlay from `promiseDialog`
  is unchanged.
- **Non-modal composer (C9).** Needs HUMAN-02 evidence.
- **Drive keyboard alternatives** (MkDrive.file.vue): not started.

## 5. What shipped

Code: `82a4e51006`. That commit also carries the shell worker's
`skipToMainContent` key (its duplicate `locale.ts` entry removed) and the
reading worker's `_reading` keys and timeline assertions. These lines share
files with compose and could not be staged on their own in this session.
Committed HEAD code already referenced the `_reading` keys.

- **Composer ledger (C3).** `postFormLedgerView` in `MkPostForm.mun` renders
  one line above the toolbar only when it has news. A failed `notes/create`
  no longer opens a modal `os.alert` over the text: the line reads
  *送信できませんでした: <reason> 入力した内容はそのまま残っています* with
  `role="alert"` and a named **Retry** (disabled while posting) that calls
  `post()` again. A successful post clears the line.
- **Restored draft (C4).** Closing still never asks (only unuploaded files keep
  the existing confirm; a pending draft save is flushed on unmount). When a
  non-empty draft is restored the line says *書きかけの内容を復元しました* with
  `role="status"` and a named **下書きを消去** that clears, deletes the draft
  and focuses the editor. The first edit dismisses it.
- **Print-form labels (C5).** CW, hashtags and every poll choice have a visible
  `<label for>`; their placeholders are gone, so the accessible name equals the
  visible text. Poll remove buttons name their choice; their target is 44px wide.
- **Composer attachments.** Tiles are named by file, reorder with
  Alt+←/→ (`aria-keyshortcuts`, focus follows the moved tile); the uploader
  thumbnail is a named button (*ファイルを開く: <name>*). Hard-coded
  `#ff2a2a`/`#f00` now read `--MI_THEME-error`.
- **Shared form controls.** `MkInput`/`MkTextarea`: real `<label for>` replaces
  the clickable label div (fixes the UI_REVIEW *Shared forms* FAIL); caption
  and the unsaved hint are linked by `aria-describedby`. With `manualSave`, an
  edited value shows *まだ保存されていません。Escキーで元に戻せます* beside Save, and
  Escape reverts to the saved value. MD preview toggle has `aria-expanded`.
  `MkSelect`: the focusable box is a named `combobox` with
  `aria-haspopup="listbox"`, `aria-expanded`, caption description.
- **Chat room form.** Persistent *メッセージ* label; attach, emoji and send are
  named `type="button"` icon buttons (send carries `aria-busy`); the attached
  file has a 44×44 named remove button that returns focus to the textarea; a
  failed send keeps the text and shows `role="alert"` reason + Retry in place.
- **Overlays (O2/O3).** `MkModal` root is `role="dialog"` `aria-modal="true"`
  (not for popup/floating) and accepts `labelledby`/`describedby`; it remembers
  the opener and returns focus there when no anchor is given. `MkDialog` is
  named by its title (or text) and described by its text; a `warning` confirm
  with Cancel rests focus on Cancel; a backdrop click does not cancel an input
  dialog whose value was edited (Escape and Cancel still do).
- **Strings.** `_compose.*` in `locales/ja-JP.yml` only.
- **Not shipped.** C6 tray, C7 saved stamp, C9 non-modal composer, Drive
  keyboard alternatives, settings page frames (no change needed beyond the
  shared controls), MkSwitch (untouched). No motion was added or changed, so
  no `MOTION_REQUESTS.md` or `HANDOFF-compose.md` entries were needed.

## 6. GIG check table

Evidence: `test/hybrid/integration.mjs` scenarios *native post form editor…*
(extended) and *form labels name their fields…* (new, `forms-fixture.mjs`
mounts the real MkInput/MkTextarea/MkDialog/MkModal), each run in Chromium and
WebKit.

| Check | Rule | Result | Evidence / note |
|---|---|---|---|
| MkInput/MkTextarea label is a real label; click focuses | FORM-01, A11Y names | PASS | Chromium + WebKit: `getByRole('textbox',{name})`, label click focuses field |
| Caption/unsaved hint describe the field | FORM-01 | PASS | `aria-describedby` resolves to caption, then caption + hint |
| Unsaved manual-save value is visible and Escape reverts it | SAVE-02 | PASS | value returns to saved, parent never updated |
| Settings "saved" confirmation per field | SAVE-01 | NOT RUN | Deferred (C7); existing `promiseDialog` success overlay unchanged |
| Composer CW/hashtags named by visible label, no placeholder | FORM-01 | PASS | both browsers |
| Poll choice labels / remove names | FORM-01, A11Y names | PASS (code) / NOT RUN (browser) | Rendered only by the full island; typecheck + build only |
| Failed send keeps text, states reason, Retry in place | STATE-04, FORM-03, STATUS-03 | PASS (view) / NOT RUN (end to end) | Ledger view: `role=alert`, reason text, Retry emits; the `notes/create` failure path needs a backend |
| Restored draft announced with Clear | SAVE-05, STATUS-02 | PASS (view) / NOT RUN (end to end) | `role=status`, Clear emits |
| No input lost on close | OVERLAY-04, SAVE-05 | PASS (code review) | close never asks; pending draft save flushed on unmount; failure path never clears |
| Attachment keyboard reorder | INTUIT-04, A11Y keyboard | NOT RUN | Needs files in the full island |
| Chat form: label, named icon buttons, remove button, Retry | FORM-01, FORM-03 | NOT RUN (browser) | Typecheck + lint + build; page needs a backend |
| Overlay is a named modal dialog | OVERLAY-02 | PASS | `getByRole('dialog',{name})` both browsers |
| Initial focus: warning confirm rests on Cancel | CONTROL-04, OVERLAY-02 | PASS | Enter on resting focus cancels |
| Escape closes; focus returns to opener | OVERLAY-02, OVERLAY-03 | PASS (keyboard-opened) | WebKit does not focus mouse-clicked buttons, so a mouse-opened dialog returns focus to `<body>` there (platform behaviour) |
| Backdrop click never discards dialog input | OVERLAY-04 | PASS | edited input survives backdrop click; Escape still cancels |
| 44px targets (new controls) | A11Y targets | PASS (CSS) / NOT RUN (measured) | ledger action, chat remove, poll remove widths |
| Contrast of ledger/labels light+dark | A11Y contrast | NOT RUN | Uses theme tokens (`--MI_THEME-error`, fg at 0.75); themed app render needs a backend |
| Renders 320/740/1280, light/dark, 200% text | VERIFY | NOT RUN | No backend in this session; ledger wraps (`flex-wrap`, `overflow-wrap:anywhere`) by construction |
| Long JA/KO/EN labels | VERIFY | NOT RUN | Same reason |
| Reduced motion / in-app animation setting | Motion | NOT APPLICABLE | No motion added |
| Transparency | Identity | NOT APPLICABLE | No new translucent surfaces |
| typecheck / eslint (touched files) / build | VERIFY-06 | PASS | `vue-tsc` clean; eslint 0 errors (warnings pre-existing); `pnpm build` done |
| SPDX | AGENTS.md | PASS for my files | One miss is another worker's `test/hybrid/.shell-probe.mjs` |
| Full `test:hybrid` | VERIFY-06 | FAIL (not mine) | timeline/sidebar scenarios failed mid-edit by the reading/shell workers; none import compose files |

---

# Round 2 (worker `compose2`, 2026-12-14)

Brief: green compose-owned tests; the round-1 skips (attachment tray, saved
stamp, Drive keyboard path, controlled switch) as design problems; a real
render of the composer, a settings page and the dialogs. Round 1's lens and
task statement (§1) stand. Off-limits at start (`git status --short`):
`.yeet/settings.json`, `packages/frontend/vite.config.ts`, `packages/modules/`.

## R2.1 Tests

The forms scenario (round 1's ~L611, now L562) was already green when this
round started: `node --test --test-name-pattern="form labels"` PASS in
Chromium, and the whole suite shows it PASS in Chromium and WebKit. Round 1's
failure was its own mid-edit fixture, fixed by `82a4e51006`. The two failures
at start (L751 *shared navigation, controlled switches…*, L890 *Mün
navigation…*) are owned by other round-2 workers. L751 times out because
`MkPageHeader.tabs.vue` now pulls in `MkEmoji`, which imports
`/client-assets/unknown.png`, a file the fixture cannot resolve. It is not a
switch fault.

## R2.2 Attachment tray (2a)

Task (HUMAN-01): *the person is about to send a note and needs to know, in one
glance before Send, everything that travels with it: who can see it, what it
answers or quotes, its CW, poll, files, tags and schedule. They need to get to
any of those parts by keyboard without hunting through a form that, with a
poll, files and a preview, is taller than a phone screen.*

| # | Candidate | P | Borrowed from | Verdict |
|---|---|---|---|---|
| T1 | Chip row of active attachments under the editor, each with × | 0.55 | Mail/Slack composers | Close to the pick, but × per chip doubles tab stops and makes removal one keystroke from loss |
| T2 | One "+" menu that swallows the toolbar | 0.40 | iMessage "+" | Rejected: power users lose one-click upload/CW, and a menu hides what exists |
| T3 | "Options" accordion around CW/poll/hashtags | 0.25 | Settings forms | Rejected: hides the state you most need to see before sending |
| T4 | Mail-style header rows (To:, Subject=CW, Visibility) that appear when set | 0.15 | Mail.app's optional header fields | Partly: borrowed the visible-label idea |
| T5 | **Enclosure line** (*このノートに: フォロワー · 返信 @alice · 注釈 · アンケート 3 · ファイル 2*): one line directly above the toolbar, in reading order, that appears only when the note carries more than text. Each part that has a place in the form is a named button that takes focus there (or opens the visibility picker). The others (reply, quote, channel, schedule) are plain text. The toolbar stays the *add* side; this line is the *what is attached* side | 0.08 | The "Encl." line at the foot of a business letter; a shipping manifest; the bottom row of Things' quick entry, which only fills once a value is set | **Picked** |
| T6 | Slash commands (`/cw`, `/poll`) typed into the text | 0.08 | Slack, Notion | Rejected: collides with MFM text and IME composition (FORM-05) |
| T7 | Postage-stamp corner showing visibility | 0.05 | Envelopes | Rejected: decorative, and it carries one fact only |

Why T5: it keeps the data model and every existing control, so power users lose
nothing. It answers T1 ("what am I sending?") at the send path. It is a
keyboard table of contents for a form that scrolls. Options stay where they are
and appear in the line only when they matter (progressive disclosure by state,
not by hiding controls).
**Main risk:** one more line of chrome that duplicates state already visible
(the header shows visibility; the CW field is visible). Mitigation: the line
is absent for a plain text note, wraps at 320px, and is 0.85em.
**Smallest test:** attach a poll and a CW in the editor fixture, so the line
reads *注釈 · アンケート*. Activating *アンケート* focuses the first choice.
**Safe option:** T1, chips with ×.

## R2.3 Saved stamp (2b)

Task: *the person changes a setting and needs to know, without looking away
from it, that it took (and where it is kept), or that it did not, with a way
to try again.*

| # | Candidate | P | Borrowed from | Verdict |
|---|---|---|---|---|
| S1 | "Saved" toast | 0.55 | Everywhere | Excluded by the brief; fails STATE-04 for failures |
| S2 | Keep `promiseDialog`'s spinner then a check overlay | 0.40 | Status quo | Rejected: modal-ish, far from the field, and the privacy page saves with no feedback at all |
| S3 | Page-level "All changes saved" bar | 0.35 | Google Docs | Rejected: does not say *which* field failed |
| S4 | `saveState` prop wired by every caller | 0.30 | Round 1 plan | Rejected as stated: 90+ call sites, and easy to forget one |
| S5 | **Dirty-bit ledger.** A settings page provides a ledger. A field that commits a value sets its dirty bit. The page's next save claims the dirty fields (it runs within the same task as the commit) and stamps each one *保存中…*, then *保存しました 14:02* (server) or *この端末に保存しました 14:02* (local preference), or *保存できませんでした: <reason> [再試行]* in place. A save that claims nothing falls back to the old dialog. A newer save on a field outranks an older response (SAVE-04) | 0.07 | Write-back CPU caches (dirty bit cleared on the bus acknowledgement); a received date stamp on a paper form | **Picked** |
| S6 | Undo snackbar "Saved · Undo" | 0.15 | Gmail | Rejected: a fake Cancel risk for committed changes (SAVE-03) |
| S7 | Silence on success, mark only unsaved and failed fields | 0.20 | SAVE-03 "may stay quiet" | Rejected: the brief asks to say *saved* |

**Main risk:** misattribution, where a dirty bit is claimed by an unrelated save.
Mitigation: dirty bits expire at the end of the task that set them, so a field
whose change triggers no save never gets stamped, and the failure mode is "no
stamp", never a false "saved". **Smallest test:** a fixture page provides a
ledger. Toggle a switch whose save resolves, which gives *保存しました*. Make the
next one reject, which gives the reason and Retry, and Retry posts again.
Device-saved preferences read *この端末に* (SAVE-01: local vs remote).
**Safe option:** S2, the existing overlay.

## R2.4 Drive keyboard path (2c)

Task: *move, rename or delete a file in Drive without a mouse, and without the
keyboard default doing the destructive thing.*

| # | Candidate | P | Verdict |
|---|---|---|---|
| D1 | `tabindex` + `role=button` on the tile; Enter = click | 0.60 | Necessary base, not enough alone |
| D2 | Visible ⋯ button per tile | 0.35 | Rejected: 2× tab stops per tile in a long grid |
| D3 | Full `role=grid` with roving focus | 0.20 | Deferred: MkDrive.vue's grid is two TransitionGroups plus infinite scroll |
| D4 | **File-manager verbs** on the focused tile, named in `aria-keyshortcuts` and the tile's description: Enter/Space = the click action (select or menu), ContextMenu / Shift+F10 = the same menu as right-click, F2 = rename, Delete = delete (the warning confirm rests on Cancel, per round 1's O3), M = move (folder picker; a single-pointer alternative to drag already exists in the menu). Arrow keys move focus between tiles | 0.10 | Borrowed from Windows Explorer and Finder | **Picked** |
| D5 | Pick-up/put-down "held" mode for moving | 0.05 | Game inventory | Rejected: hidden mode state; the folder picker already covers it |
| D6 | Per-tile checkbox and a bulk bar | 0.15 | Google Photos | Out of scope (selection already exists via edit mode) |

The Mün rule says to convert rather than extend Vue markup. The tile hosts
`MkDriveFileThumbnail.vue` (a Vue image/blurhash component used elsewhere), so
a Mün tile cannot render its body yet. Converting is not practical in this
round, and the change is limited to attributes and a key handler on the
existing root. **Risk:** single-letter M fires while typing. It only listens on
the tile itself, never inside fields. **Safe option:** D1 alone.

## R2.5 Controlled switch (2d)

Rejected as already done. `MkSwitch` is a controlled Mün `role=switch`
(`0faa17edf9`) with `aria-checked`, a real `<label for>`, a caption
description, 44px width / 44px coarse height, a forced-colors knob, and state
shown by knob position as well as colour. The *shared navigation, controlled
switches* scenario covers Space and label click. This round adds only the
saved stamp to it.

## R2.6 Non-modal composer (recorded decision, not built)

Recommendation: **keep the composer modal; do not build a docked sheet
until a task test shows the need.** Round 1 removed the main reason people ask
for a docked composer: losing text. Close never asks, the draft is kept and
announced on reopen, and a failed send stays in place with Retry. What remains
is *writing while reading* (quoting from a thread, checking a profile). For
that, OVERLAY-01 favours non-modal, but it costs a second focus region, a
docked layer the shell must own (and z-scale space), and mobile keyboard
overlap.
What a HUMAN-02 task test must show to change this decision: with 5+ people,
tasks "reply to a thread citing two earlier notes" and "write a note while
checking a linked profile". Measure (a) opens/closes of the composer per task,
(b) text lost or retyped, (c) time to finish, against a prototype docked sheet.
Build only if the docked sheet cuts (a) by half without raising (b), and
people with a screen reader can still find the composer (landmark plus a
shortcut back). The prototype belongs to the shell owner's layer scale
(`--MI-layer-*`).
