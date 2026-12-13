# Independent Vue and Mün frontend

Vue remains the application shell (`src/boot/main-boot.ts`), NIRAX router owner,
and owner of established account, preferences, API, streaming and dialog services.
No backend source or contract changes are required.

Direction (2026-12-10): all misutgaru UI is to be Mün. Vue keeps only the boot,
router and service layer above; every visible component moves to a native view.
A conversion puts the view in a `.mun` file with a sibling `.module.scss`, the
island glue in `src/hybrid/<name>.ts` (`defineMunIsland` plus an HMR
`replaceRender`), a declaration in `src/types/mun.d.ts`, and leaves the `.vue`
file as a thin host passing frozen inputs and services to `<MunIsland>`. Shell
chrome converted so far: universal sidebar, activity preview control, edge blurs and phone dock, `ThemePreviewing`, `announcements`, `stream-indicator`, `ReloadSuggestion`,
`titlebar`, `mobile-post-button` and `PreferenceRestore`; components converted: `MkRemoteCaution`, `MkUserOnlineIndicator`, `MkGoogle`, `MkCodeInline`, `MkDivider`, `MkPolkadots`, `MkPositionSelector` and `MkFeaturedPhotos`. Hosts that still wrap
Vue components (the notification card, statusbars, widget panels) wait until those
components are converted.

## Build and checkout

The framework sources come from the local Mün checkout (sibling `../Mun`, or
`MUN_DIR`). `scripts/sync-mun.mjs` copies its seven `@mun-ui/*` packages
(working tree, uncommitted changes included, without `node_modules`/`dist`) into
the ignored `packages/modules/Mun` workspace and records the source revision in
`packages/modules/Mun/MUN_SOURCE`. `pnpm build`, `pnpm dev`, `./serve.sh`
(Docker Compose) and `./serve.sh --apple-container` all run it first, so every
build uses the latest local Mün. Image builds cannot reach `../Mun`; they use the
snapshot inside the build context. Do not install published `@mun-ui/*` or older
`@mun/*` packages alongside it.

For a fresh checkout:

```sh
pnpm mun:sync   # MUN_DIR may select a different framework checkout
pnpm install
pnpm build:mun
pnpm --filter frontend typecheck
pnpm --filter frontend build
pnpm --filter frontend test:hybrid
```

Re-run `pnpm install` when the sync reports changed Mün manifests. `pnpm dev`
syncs and builds Mün before starting its existing frontend server. Framework
sources edited during development need `pnpm mun:sync && pnpm build:mun`.

`packages/frontend/vite.config.ts` runs the actual Mün compiler plugin only on
`.mun` files and retains `@vitejs/plugin-vue` for SFCs. Vue/TypeScript sources
never pass through Mün lowering. Host adapters have explicit TypeScript contracts;
`.mun` exports are declared in `src/types/mun.d.ts`. Add accurate declarations for
new typed Mün entries. Mün language bodies are compiled by Mün, not typechecked
by vue-tsc; this app does not currently generate their export declarations.

Workspace dependencies build core/compiler/web in order. Vite dedupes Vue and
canonical Mün core/web packages. Native runtime imports live in lazy island
entries, preserving dynamic imports, code splitting and tree shaking.

## DOM ownership and lifetime

`src/components/MunIsland.vue` creates one empty div or span, with no Vue children
or slots. Vue owns its placement/attributes; Mün owns every descendant, including
text, events, refs and lifecycle effects. Never put Vue children, `v-html`, or a
Vue Teleport target inside that subtree. Compose frameworks using separate
containers. Normal event bubbling, inherited fonts, theme variables and global
styles remain available, without Shadow DOM or iframes.

The neutral `IslandDefinition.mount(host, context)` contract returns an idempotent
disposer. `src/hybrid/mun-island.ts` implements it using `@mun-ui/web.mount` and
native View Graphs directly, with no Vue imports or VNodes. Each mount gets an
isolated input State and renderer lifetime. Input replacements invalidate a stable
host View without remounting: compatible updates retain local State, DOM and focus.

Keep loader/services identities stable in Vue setup. Replacing either, or the
container tag, replaces the island. Route removal, unmount and KeepAlive
deactivation dispose it and abort the context signal. KeepAlive reactivation
starts fresh; store durable screen state in its established owner. A generation
check rejects stale async imports and suppresses disposed islands' outputs.

The boundary emits `ready`, `error`, and `event(name,payload)`. Load/mount/disposal
errors go to the host, without a compatibility-renderer fallback. Async service
operations should use `context.signal` and handle their own errors. Later native
renderer callback exceptions use normal browser error reporting; the current
native renderer has no Vue-style errorCaptured boundary.

Mün disposal releases View subscriptions/lifecycles, DOM event/ref resources,
geometry/lazy observers and motion resources. Components must release external
resources in `.onDisappear` or bind them to the context AbortSignal.

## State, events and application services

`src/hybrid/contracts.ts` contains no renderer/reactivity imports. Inputs are
plain immutable snapshots replaced explicitly, never deep-watched. Do not pass
Vue proxies/refs or Mün State across the boundary. Output events use `context.emit`
or typed callbacks. `createSnapshotChannel` is notification plumbing, not a new
application store.

`src/hybrid/application.ts` defines neutral session, navigation, typed Misskey API
and confirm-dialog interfaces. `vue-application.ts` implements them through the
existing `$i`, NIRAX mainRouter, misskeyApi and os.confirm, without another session,
router, client, cache or auth flow. Session snapshots expose identity/roles without
tokens. Subscriptions allocate watchers/listeners only while subscribed and return
unsubscribe functions. Account switching retains existing reload semantics. API
payloads are copied because the existing client appends credentials internally.

Pass `vueApplicationServices` to screen islands as needed. Future Mün shells can
implement these contracts and host Vue in separate containers using the same
mount/dispose contract. A reverse Vue adapter and shell migration remain future
work. Shared dialog/overlay services preserve existing focus, shortcuts, stacking
and navigation ownership; islands should not install competing global handlers.

## Shipped integrations and preserved work

- `MkNumber.vue` lazily hosts `src/components/MkAnimatedNumber.mun`, adapted from
  the existing native number implementation. Its formatter uses the shell's
  existing locale formatter. The component and typed animation service are local
  to this repository; there is no dependency on `Misutgaru-Mun`.
  Timing and overlapping transitions are preserved; disposal cancels pending RAFs.
- `MkUserPopup.vue` keeps the established Vue profile widgets, loading/error
  handling, follow controls and popup motion. `MkUserPopupCard.mun` renders the
  banner, avatar backing, biography section and menu button in a native island;
  its immutable snapshot contains only presentation values and its menu event
  returns to the Vue shell. The Vue MFM widget shares the section's grid cell
  without becoming a native DOM descendant. Follow stream updates are forwarded
  by the existing follow button to refresh the popup's user snapshot. A native
  card subgrid and the Vue widgets share tracks in the Vue-owned popup shell:
  no Vue nodes or Teleport targets occur inside the Mün-owned host. The widgets
  remain Vue-owned because the native renderer cannot host `@mun-ui/vue`
  components. `MkUserPopupBlur.mun` independently renders the native blur,
  retaining radial profile, clipping and transition duration.
- `MkPostForm.vue` renders the whole form as one native island
  (`postFormView` in `MkPostForm.mun`, `src/hybrid/post-form.ts`): header and
  footer toolbars, reply/renote target notes, quote and recipient rows, info
  banners, the editor (CW, text, hashtags, counters, channel bar, datalist),
  attachments with native drag sorting, uploader items and tip, the poll editor
  and the note preview. MFM and avatars reuse the note services and views.
  Vue keeps all state, drafts, drag-and-drop of new files and every handler
  (the attachment menu lives in `utility/post-form-attach-menu.ts`). The island
  emits named events; a stable per-key `slot` service registers elements (menus,
  tour, autocomplete, caret code), tooltips and the click animation. Field
  values are Vue-owned like `v-model`: IME input commits on compositionend, and
  a sync watcher writes programmatic values to the field so caret code never
  races the island render. Autocomplete and autofocus attach when the fields
  arrive.
- The page header now composes native controls and tabs in a single Mün graph.
  The universal sidebar uses `sidebar.mun` for account, destinations, pinned
  shortcuts and compose. The deck uses a separate Vue navbar. Its old
  `navbar.mun` adapter remains inactive.
- Loading, empty and error states import the native feedback definition eagerly
  so the Retry control works when a later chunk request fails. Other islands
  generally use lazy loaders.
- The active frontend has no `@mun/vue` or `@mun-ui/vue` dependency.

Typed lazy entries explicitly accept their `.mun` dependencies for HMR and call
`replaceRender` on the native definition. Only live native mounts invalidate;
Mün reconciles changed View types and owns disposal, while Vue state stays mounted.
Structural edits can reset Mün state; host/runtime edits can still trigger normal
Vue HMR or a Vite reload. Ordinary input updates preserve state.

## Verification checkpoint

Framework revision: `f27c00cc3985082e90d5efd0ca948a0622553291` in the existing `packages/modules/Mun` checkout.
No framework changes were required. The previous active adapter Views use APIs
removed from the current core. Their Vue hosts now use the preserved Vue
templates, while native islands use the current compiler and DOM renderer.

`pnpm --filter frontend test:hybrid` uses Chromium, the actual Vite compilers and
native DOM renderer to verify:

- Vue-only loading without Mün runtime requests, native-only rendering and both
  renderers together; reactive inputs, events, stable DOM identity and focus;
- disposal, repeated mounts, canceled delayed imports, load-error isolation,
  Mün HMR retaining Vue state, and navigation between fixture pages;
- the actual MkNumber integration's animation, input update, locale formatter
  and pending animation-frame cleanup;
- production fixture splitting with no Vue adapter in its module graph.

Passed in `~/Code/misutgaru`: native workspace build, frontend vue-tsc, full
production build with locale bundles, all 40 frontend unit files / 244 tests,
the Chromium hybrid browser suite, repository integrity, and SPDX checks.
Existing build/unit warnings remain. Source inventory generation includes `.mun`
and uses the local pinned upstream checkout for comparison.
Live authenticated end-to-end posting/search/notification flows are outside this
checkpoint. Pre-existing backend translation work is preserved byte-for-byte;
this frontend integration makes no backend source or API changes.

## Native notes timeline

`MkStreamingNotesTimeline.vue` keeps the paginator, polling, streaming, queue
and pull-to-refresh, and renders its list as one island (`hybrid/timeline.ts`,
`MkTimeline.mun`): the new-notes button, notes, day separators, ads and
load-more. The look and motion match the former template and CSS module value
for value: rows enter over 0.7s and leave by collapsing over 0.2s with the
former cubic-Bézier curves (Mün `Animation.timingCurve` and per-side
`Transition.asymmetric` animations), and a host-side FLIP pass replaces
TransitionGroup's move class for rows that shift. Each note's state stays in Vue
through the renderless `MkNoteState.vue`, which runs the same `useNoteIsland`
composable as `MkNote.vue` and registers its snapshot channel and services
(null for hard-muted notes, whose separator and ad remain). Notes inside the
timeline report their root through `widthRef`; it takes focus, shortcuts and the
offscreen animation pause in place of an island host. The only remaining CSS is
the note focus ring and that pause. Ads are chosen once per row
(`utility/choose-ad.ts`, shared with `MkAd.vue`).

Ref attachments memoized per key (`userPreview`, `tooltip`, `urlPreview`) serve
several elements; the avatar and the name link share one user preview.

## Additional native sections

The typed `hybrid/page-header.ts` entry mounts `MkPageHeader.mun`. The host
passes a limited identity snapshot, tab and action descriptors, and services.
Mün composes the title, avatar, status, mobile navigation, actions and tabs.
`MkTabs.mun` also handles standalone strips and bottom navigation. The shared
`FloatingBar` view applies a directional ProgressiveBlur across each sticky
edge. The tint uses the page header theme and becomes solid when blur is
disabled or unavailable. Preserve the shell's sticky height measurements.

On the timeline, FeedBar displays the current source, a separate source strip,
and an expandable filter group. The timeline host owns saved filter values.
The floating phone dock owns section switching when tabs are at the top.
The universal shell places the activity panel beside the feed when space
permits. The preview reads one notification with markAsRead disabled.
The panel hosts existing Vue notification and widget components alongside
native controls. Shared SCSS mixins in `_control-depth.scss` light raised
and recessed controls from the same direction.

The shared tooltip implementation exposes `attachTooltip` to both Vue
directives and native refs. Browser tests cover action updates, disposal,
drawer navigation, moving tabs between edges, and switching blur off.
See [the GIG review](UI_REVIEW-2026-12-13.md) for outstanding checks.

## Docker deployment verification

`./serve.sh` was run end-to-end in `~/Code/misutgaru` after the native renderer
manifest was included in Docker's dependency-install stage. It exited 0, and
web, PostgreSQL and Redis reached healthy status. A Chromium visit to the live
localhost service returned HTTP 200, mounted Vue and two native Mün islands,
and raised no page exceptions.

A separate infrastructure failure occurred when the macOS host disk filled:
the AppleDocker VM entered emergency read-only mode. After reclaiming generated
build outputs and restarting the container engine, a test container could start
and the complete serve script succeeded. A bare Dockerfile syntax-stage error
can therefore reflect engine/filesystem failure; check a simple container start
and engine logs before changing application code. No persistent data volumes
were removed.

Sidebar sticky-header and footer fades also use native Mün `ProgressiveBlur`
with continuous top/bottom linear profiles. Legacy CSS backdrop-filter pseudo
elements were removed; the native trailing-edge profile remains in place.

Mobile drawers use a viewport-wide exposed-page host (`100vw - panel width`)
and a normalized Mün `BlurProfile.linear` fade. Desktop sidebars do not mount
an outside-edge blur: their neighboring main content remains sharp. The mobile host spans the exposed viewport; a fixed
96px host previously left an abrupt clear region in that page. Chromium and
WebKit regression checks cover 393px, 430px and 768px viewports using the production CSS module and native view.

Mobile navigation keeps the full-height blur behind the status bar while the
sticky header/footer and landscape inset protect interactive controls. Safe-area
padding belongs to navbar content, not the outer drawer. Native `NavbarEdgeBlur`
uses Mün state and `onAppear` to fade its ProgressiveBlur amount after the first
paint, cancelling pending animation frames on disappearance. Application animation
preferences and system reduced motion skip the fade. Browser regression checks
use the actual navbar CSS and native view, including nonzero top/bottom/left
insets, scrolled sticky controls, repeated appearances, and immediate disposal.

## Native menus (2026-10-31)

`MkMenu.vue` is now an application boundary for `MkMenu.mun` and the independent
`hybrid/menu.ts` controller. The native island owns every menu row, switch, radio
option, recursive submenu, hover prediction cone, keyboard/focus handler and
spring. `hybrid/menu-vue.ts` converts existing `MenuItem` refs, computed labels,
promises and callbacks into immutable snapshots. Only rich avatars/user names
and arbitrary `type: 'component'` extensions retain explicit, empty Vue leaf
containers; neither renderer patches the other's descendants. Each leaf has a
stable native View boundary so parent/menu updates cannot reconcile away the
Vue-owned content. The feed owns and disposes those leaf renderers.

Popup, drawer and floating presentations retain their Vue modal placement,
stacking and focus-return services. Their foreground scale/opacity and edge blur
are native. Floating menus also use Mün for the optional light viewport blur.
The modal's `nativeContentMotion` option prevents a competing CSS animation or
an opacity ancestor from isolating the backdrop. Transform origins follow the
anchor/flip direction (bottom-center for drawers). Reduced motion disables the
spring, and reduced transparency hides the native blur. Closures wait for the
spring's actual completion, emit closing/closed once, and release handlers,
observers, motion subscriptions, pending frames and child feeds on disposal.
Late async children cannot resurrect a dismissed menu. Non-drawer panels keep
their intrinsic width during lazy mounting; modal resize placement is coalesced
outside ResizeObserver delivery to prevent WebKit feedback loops or gradual
width growth at viewport edges.

Menu-specific verification:

```sh
node scripts/test-mun-menu.mjs
MENU_BUILD=1 node scripts/test-mun-menu.mjs
```

The fixture compiles the Vue baseline from `643be76172` and the current native
implementation with the real compilers. It compares settled foreground pixels
in Chromium and WebKit (all row kinds, explicit width/height, centered alignment,
touch sizing, and popup/drawer/floating/context wrappers). Blur and motion are
intentionally excluded from baseline pixel comparisons and exercised separately.
Behavior checks cover reactive switches/radio options/labels, promises, nested
children and viewport flips, drawers, link modifiers, focus trapping/return,
outside dismissal, spring completion, reduced motion, visible native blur and
unmount/async cleanup. The fixture probes actual backdrop compositing first:
macOS headless WebKit can report support but render even a bare filtered div
without blur. In that environment WebKit still checks blur styles and the absence
of isolating opacity/mask ancestors; Chromium checks actual blur pixels for every
presentation. Keep edge masks on the filter layer itself, never on a blur ancestor.
This is local browser validation, not a production deploy
or an authenticated end-to-end check of `pub.k-y.moe`.

Validated in this workspace: both menu fixture modes above in Chromium/WebKit,
frontend typecheck/build, hybrid integration, SPDX and repository integrity.
Targeted ESLint completed with warnings and no errors.

## Note media downloads

Notes with attachments expose a download action for both signed-in and guest
menus. Pure renotes use the displayed note's attachments; quotes keep their own
attachment scope. The action waits for menu cleanup before opening the picker,
avoiding two competing focus traps during the menu's exit animation.

`MkMediaDownloadDialog.vue` owns the established modal/service lifecycle and a
fixed attachment selection snapshot. `MkMediaDownload.mun` owns the independent
native picker: checkboxes, thumbnails, controls, feedback, and local keyboard
navigation. Only loading/error recovery is a separate Vue-owned sibling.
`hybrid/media-download.ts` is the typed lazy boundary; no Mün graph is rendered
through Vue. Existing theme tokens and a flat list follow the Desktop/GIG guide's
selection, modal, reflow, and truthful-progress rules (DATA-02/04, OVERLAY-02/03,
LAYOUT-03/05, STATE-02/04/05). The modal has a bounded scrollable body and a
reachable footer; it uses the shell's safe-area-aware dialog placement.

The picker never fetches originals before confirmation. It respects sensitive
media/data-saver/animation preferences for thumbnails and never autoplays media.
Downloads fetch original URLs sequentially and hand blob URLs to the browser,
preserving filenames even across origins. CORS/HTTP failures remain per-file
with retry and an explicit original-file link; successes leave selection so a
retry cannot repeat them. Closing aborts unfinished requests and queued work,
but cannot undo downloads already handed off. Feedback deliberately says "sent
to browser", not "saved": browser permissions and final disk persistence are
outside the app's control. Blob URLs are revoked after a Safari-compatible delay.

Verification: `node scripts/test-media-download.mjs` runs the actual menu, modal,
Vue/Mün compilers and native renderer in Chromium and WebKit at 1280, 393 and
320 CSS pixels. It covers menu visibility (guest/account/renote/quote), keyboard
and touch selection, focus retention/trapping/return, original bytes/filenames,
partial retry, duplicate-operation guards, cancellation, and a real second HTTP
origin accepting/rejecting CORS. Rendered geometry checks cover long filenames,
17 attachments, horizontal overflow, footer reachability, and 200% text at 393px.
It writes screenshots to `/tmp/misutgaru-media-download`. These are local fixture
checks, not an authenticated production flow or a manual screen-reader audit.
Only the Japanese source locale is edited; other translations follow the
existing localization workflow and fall back to Japanese for the new keys.

PASS in this workspace: the Chromium/WebKit fixture, frontend typecheck/build,
all 43 frontend unit files (255 tests), targeted ESLint (no errors), SPDX, and
repository integrity. NOT RUN: authenticated live-instance workflows and manual
assistive-technology/device testing. Legacy Vune checks are not applicable to
this checkout (the commands/scripts no longer exist).
