# Handoff from worker `shell`

Changes the shell redesign needs in files it does not own (dirty at start,
animation-owned, or shared). Each entry names the file, the place, and
before/after. Decision record: `docs/redesign/shell.md`.

## 1. Commit the skip-link locale key (shared locale files)

- **Files:** `locales/ja-JP.yml`, `packages/i18n/src/autogen/locale.ts`
  (both dirty with the `reading` and `compose` workers' uncommitted keys).
- **State:** the key is already in the working tree, directly after `skip:`:
  - ja-JP.yml: `skipToMainContent: "メインコンテンツへ移動"`
  - locale.ts: the matching `"skipToMainContent": string;` entry with its JSDoc.
- **Ask:** whoever commits these two files next should keep that line. The shell
  worker could not stage one hunk (`git apply --cached` is not allowed in its
  session), and staging the whole files would have committed the other workers'
  lines. The sidebar skip link (`sidebar.mun`, `sidebar.vue`,
  `sidebar.module.scss`, `hybrid/sidebar.ts`) depends on this key. If those four
  files are still uncommitted, commit them together with the locale files.
  Until the key exists the view leaves the link out (`if !input.drawer && t.skip`).

## 2. Page header: the place name at every width (D2, NAV-01)

- **File:** `packages/frontend/src/components/global/MkPageHeader.vue` (dirty,
  animation agent), line ~57.
- **Before:** `hideTitle = omit || props.hideTitle || (props.canOmitTitle && props.tabs.length > 0)`.
  On a page with tabs the header drops the page name, so at phone width the
  only thing that names the place is the tab row, which names a *section* of it.
- **After:** keep the title whenever there is no `feed` identity to stand in
  for it, and let the tabs shrink first:
  `hideTitle = omit || props.hideTitle || (props.canOmitTitle && props.tabs.length > 0 && props.feed != null)`.
  The timeline's feed header already names the feed (`props.feed`), so the home
  page loses nothing. Other tabbed places (Drive, Settings, a user page) keep
  their name.
- **Check:** at 320px, open `/my/drive` and `/settings/profile`; the header
  shows the place name. In greyscale the sidebar's current place and the header
  name agree.

## 3. Phone feed picker (D2)

- **File:** `MkPageHeader.mun` / `hybrid/page-header.ts` (dirty) and the phone dock
  `ui/_common_/mobile-post-button.*` (dirty).
- **Ask:** on the compact tier the feed name in the header should be the button
  that opens the feed list (Home / Local / Social / Global / lists / antennas /
  channels) as a sheet, instead of a separate tab strip. Feed identity then
  lives in one place on phones. No shell change is needed: the header already
  gets `feed`.

## 4. Pre-existing hybrid test failure (phone dock)

- **File:** `packages/frontend/test/hybrid/integration.mjs`, test "Mün navigation
  preserves destinations…", the step `getByRole('button', { name: 'Compose', exact: true })`
  (line 891 at the time of writing).
- **Cause:** the dirty `mobile-post-button.*` no longer exposes the dock button
  under that name. The sidebar steps earlier in the same test pass. Whoever owns
  the dock should update either the button's name or the assertion.

## 5. `os.openDestination` is now unused

- **File:** `packages/frontend/src/os.ts`, `openDestination()` (around lines
  251–266).
- **Why:** sidebar destinations navigate now (commit f2b4fb3134) and 구름's
  `navHook` still turns them into windows. Nothing calls `openDestination`.
- **Ask:** delete it in the next change that touches `os.ts`. The shell worker
  left it alone because `os.ts` is shared.

## 6. Deck's left navbar: skip link and focus after navigation

- **Files:** `ui/_common_/navbar.mun`, `ui/_common_/navbar.vue`, `ui/deck.vue`.
- **Ask:** deck renders `navbar.vue`, not `sidebar.vue`, so it has a
  `<main id="MI-main">` landmark but no skip link yet. Repeat the sidebar
  pattern: a first `a.skip` that calls a `skip()` service focusing `#MI-main`
  (deck's main also needs `tabindex="-1"` and `outline: none`). Not done in this
  pass to keep the change reviewable.
