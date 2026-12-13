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

Filled in at the end of the work; see §6 for evidence.

## 6. GIG check table

Filled in at the end of the work.
