<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
Shared sidebar for desktop and the mobile drawer. Vue only composes sibling
containers: the Mün islands own the head (with its destination slots), every blur and
the bottom sheet/dial; Vue keeps the latest notification and the widgets, which
are existing Vue components.
-->
<template>
<div :class="[$style.root, { [$style.drawer]: props.asDrawer }]">
	<MunIsland :class="$style.headIsland" :load="loadHead" :inputs="headInputs" :services="headServices" @error="report"/>

	<button
		v-if="latest"
		class="_button"
		:class="$style.notification"
		:aria-label="OPEN_NOTIFICATIONS"
		@click="openNotifications"
	>
		<div :class="$style.notificationBody" inert>
			<MkNotification :notification="latest" :withTime="true" :full="false"/>
		</div>
		<MunIsland :class="$style.veil" :load="loadBlur" :inputs="veilInputs" aria-hidden="true" @error="report"/>
		<span :class="$style.notificationLabel"><i class="ti ti-bell"></i>{{ OPEN_NOTIFICATIONS }}</span>
	</button>
	<MunIsland v-else :class="$style.notificationEmpty" :load="loadNotificationEmpty" :inputs="notificationEmptyInputs" :services="notificationEmptyServices" @error="report"/>


	<div :class="$style.widgets">
		<div :class="$style.widgetsScroll">
			<XWidgets :class="$style.widgetsInner"/>
		</div>
		<MunIsland :class="[$style.edge, $style.edgeTop]" :load="loadBlur" :inputs="topInputs" aria-hidden="true" @error="report"/>
		<MunIsland :class="[$style.edge, $style.edgeBottom]" :load="loadBlur" :inputs="bottomInputs" aria-hidden="true" @error="report"/>
	</div>

	<MunIsland :class="$style.sheetIsland" :load="loadSheet" :inputs="sheetInputs" :services="sheetServices" @error="report"/>
</div>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref, shallowRef, unref } from 'vue';
import * as Misskey from 'misskey-js';
import type { SidebarHeadServices, SidebarItem, SidebarNotificationEmptyServices, SidebarSheetServices, SidebarOpenServices } from '@/hybrid/sidebar.js';
import MunIsland from '@/components/MunIsland.vue';
import MkNotification from '@/components/MkNotification.vue';
import XWidgets from '@/ui/_common_/widgets.vue';
import * as os from '@/os.js';
import { miLocalStorage } from '@/local-storage.js';
import { getSidebarListKeys, navbarItemDef, sidebarSheetKeys } from '@/navbar.js';
import { i18n } from '@/i18n.js';
import { host } from '@@/js/config.js';
import { prefer } from '@/preferences.js';
import { $i } from '@/i.js';
import { getAccountMenu } from '@/accounts.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { useStream } from '@/stream.js';
import { shellTier } from '@/utility/shell-tier.js';
import { mainRouter, useRouter } from '@/router.js';

const props = defineProps<{ asDrawer?: boolean }>();
const emit = defineEmits<{ (ev: 'navigate'): void }>();

const OPEN_NOTIFICATIONS = i18n.ts.openNotifications;

const router = useRouter();
const compact = computed(() => props.asDrawer === true || shellTier.value === 'compact');
const report = (error: unknown) => console.error('Sidebar island failed', error);

const loadHead = () => import('@/hybrid/sidebar.js').then(m => m.sidebarHead);
const loadSheet = () => import('@/hybrid/sidebar.js').then(m => m.sidebarSheet);
const loadNotificationEmpty = () => import('@/hybrid/sidebar.js').then(m => m.sidebarNotificationEmpty);
const loadBlur = () => import('@/hybrid/sidebar.js').then(m => m.sidebarBlur);

const animated = computed(() => prefer.s.animation);
const veilInputs = computed(() => Object.freeze({ kind: 'veil' as const, animated: animated.value }));
const topInputs = computed(() => Object.freeze({ kind: 'top' as const, animated: animated.value }));
const bottomInputs = computed(() => Object.freeze({ kind: 'bottom' as const, animated: animated.value }));

// ---- Destinations ----
// Everything except the timeline opens as a window (a bottom sheet on phones),
// so the timeline below always stays in place.
const special: Record<string, { title: string; icon: string; to?: string; show?: () => boolean; run?: (anchor: HTMLElement) => void }> = {
	settings: { title: i18n.ts.settings, icon: 'ti ti-settings', to: '/settings' },
	controlPanel: { title: i18n.ts.controlPanel, icon: 'ti ti-dashboard', to: '/admin', show: () => $i != null && ($i.isAdmin || $i.isModerator) },
	more: {
		title: i18n.ts.more, icon: 'ti ti-grid-dots',
		run: async anchor => {
			const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkLaunchPad.vue').then(x => x.default), { anchorElement: anchor }, {
				closed: () => dispose(),
			});
		},
	},
};

function describe(key: string): SidebarItem | null {
	const s = special[key];
	if (s) return s.show && !s.show() ? null : { key, title: s.title, icon: s.icon };
	const def = navbarItemDef[key];
	// navbarItemDef is reactive, so its computed refs arrive already unwrapped.
	if (def == null || unref(def.show) === false) return null;
	return { key, title: def.title, icon: def.icon, indicated: unref(def.indicated) ?? false, active: def.to != null && router.currentRoute.value.path === def.to };
}

// navbarItemDef actions anchor their popups to ev.currentTarget.
function open(key: string, anchor: HTMLElement) {
	const s = special[key];
	const def = navbarItemDef[key];
	if (s?.run) { s.run(anchor); return; }
	const to = s?.to ?? def?.to;
	if (to != null) {
		os.openDestination(to);
		emit('navigate');
		return;
	}
	def?.action?.({ currentTarget: anchor, target: anchor } as unknown as PointerEvent);
}

const openServices: SidebarOpenServices = { open };

const headServices: SidebarHeadServices = {
	...openServices,
	async accountMenu(anchor) {
		const items = await getAccountMenu({ withExtraOperation: true });
		// Slots are edited by right-click; touch has no right-click, so offer it here too.
		os.popupMenu([...items, { type: 'divider' }, { type: 'button', icon: 'ti ti-apps', text: i18n.ts.editNavbar, action: () => editSlots(anchor) }], anchor);
	},
	compose() { void os.post(); emit('navigate'); },
	// Home is the one destination that replaces the main view instead of opening a window.
	home() { mainRouter.push('/'); emit('navigate'); },
	editSlots,
};

const headInputs = computed(() => Object.freeze({
	account: Object.freeze({ name: $i?.name ?? $i?.username ?? '', username: $i?.username ?? '', avatarUrl: $i?.avatarUrl ?? null }),
	host,
	compact: compact.value,
	slots: Object.freeze(slotKeys.value.map(describe).filter((x): x is SidebarItem => x != null)),
	homeActive: router.currentRoute.value.path === '/',
	text: Object.freeze({ account: i18n.ts.accounts, home: i18n.ts.home, search: i18n.ts.search, note: i18n.ts.note, slots: i18n.ts.navbar }),
}));

// ---- Slots: four customizable destinations, stored per device ----
const SLOTS_KEY = 'miux:sidebarSlots' as const;
const SLOT_COUNT = 4;
// Only a stored array of strings counts; anything else (missing, corrupt) means "defaults".
const readSlots = (): string[] | null => {
	try {
		const v: unknown = JSON.parse(miLocalStorage.getItem(SLOTS_KEY) ?? 'null');
		return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : null;
	} catch { return null; }
};
const validSlots = (keys: readonly string[]) => keys.filter(key => navbarItemDef[key] != null).slice(0, SLOT_COUNT);
const defaultSlots = () => getSidebarListKeys().slice(0, SLOT_COUNT);
const storedSlots = readSlots();
// A saved choice whose keys all vanished (items removed) falls back to the defaults.
const slotKeys = ref(storedSlots == null || validSlots(storedSlots).length === 0 ? defaultSlots() : validSlots(storedSlots));
// Unlike getSidebarListKeys, a shorter list stays short: removing a slot never re-adds the defaults.
function setSlots(keys: string[]) {
	slotKeys.value = validSlots(keys);
	miLocalStorage.setItem(SLOTS_KEY, JSON.stringify(slotKeys.value));
}
function resetSlots() {
	miLocalStorage.removeItem(SLOTS_KEY);
	slotKeys.value = defaultSlots();
}
function editSlots(anchor: HTMLElement) {
	const candidates = Object.keys(navbarItemDef).filter(key => describe(key) != null);
	os.popupMenu([
		{ type: 'label', text: i18n.ts.editNavbar },
		...candidates.map(key => {
			const item = describe(key)!;
			const on = slotKeys.value.includes(key);
			return {
				type: 'button' as const, icon: item.icon, text: item.title, active: on,
				action: () => {
					// Keep at least one slot: an empty row has nothing left to right-click to edit it.
					if (on && slotKeys.value.length === 1) return;
					if (on) setSlots(slotKeys.value.filter(k => k !== key));
					else setSlots(slotKeys.value.length < SLOT_COUNT ? [...slotKeys.value, key] : [...slotKeys.value.slice(0, -1), key]);
				},
			};
		}),
		{ type: 'divider' },
		{ type: 'button', icon: 'ti ti-reload', text: i18n.ts.default, action: resetSlots },
	], anchor);
}

// ---- Bottom sheet ----
const expanded = ref(false);
const sheetServices: SidebarSheetServices = {
	...openServices,
	toggle() { expanded.value = !expanded.value; },
};
const sheetInputs = computed(() => Object.freeze({
	items: Object.freeze(sidebarSheetKeys.map(describe).filter((x): x is SidebarItem => x != null)),
	expanded: expanded.value,
	animated: animated.value,
	text: Object.freeze({ more: i18n.ts.more, expand: i18n.ts.showMore, collapse: i18n.ts.showLess }),
}));

// ---- Latest notification ----
const latest = shallowRef<Misskey.entities.Notification | null>(null);
function openNotifications() {
	os.openDestination('/my/notifications');
	emit('navigate');
}
const notificationEmptyInputs = Object.freeze({ text: i18n.ts.notifications });
const notificationEmptyServices: SidebarNotificationEmptyServices = { openNotifications };
onMounted(async () => {
	if ($i == null) return;
	const list = await misskeyApi('i/notifications', { limit: 1 }).catch(() => []);
	latest.value = list[0] ?? null;
});
if ($i != null) {
	const connection = useStream().useChannel('main');
	connection.on('notification', n => { latest.value = n; });
	onUnmounted(() => connection.dispose());
}
</script>

<style lang="scss" module>
.root {
	--sb-pad: 14px;
	--sb-sheet-collapsed: 112px;
	position: relative;
	isolation: isolate;
	display: grid;
	// Head, latest notification, widgets. The widgets row takes the rest of the
	// height (minmax(0, …) lets it shrink) so the widget list scrolls inside
	// instead of being clipped at the sidebar's bottom edge.
	grid-template-rows: auto auto minmax(0, 1fr);
	align-content: start;
	width: 300px;
	height: 100%;
	box-sizing: border-box;
	// No bottom padding: widgets run under the collapsed sheet and pad their own end.
	padding: env(safe-area-inset-top) 0 0 env(safe-area-inset-left);
	background: var(--MI_THEME-navBg);
	color: var(--MI_THEME-navFg, var(--MI_THEME-fg));
	overflow: hidden;
}

.drawer {
	width: min(86vw, 320px);
	background: transparent;
}

.headIsland {
	display: block;
	padding: 0 var(--sb-pad);
}

.notification {
	position: relative;
	display: block;
	margin: 2px var(--sb-pad) 4px;
	min-height: 36px;
	border-radius: 12px;
	overflow: hidden;
	text-align: left;
	background: color(from var(--MI_THEME-fg) srgb r g b / 0.04);
}

// Host of the Mün empty-slot island; the button inside carries its own look.
.notificationEmpty {
	display: block;
	margin: 2px var(--sb-pad) 4px;
}

.notificationBody {
	pointer-events: none;
	// Compact but complete: shrink the card, never clip it.
	zoom: 0.8;
}

.veil, .notificationLabel {
	position: absolute;
	inset: 0;
	pointer-events: none;
	opacity: 0;
	transition: opacity .22s ease;
}

.veil { display: block; }

.notificationLabel {
	display: flex;
	align-items: flex-end;
	justify-content: flex-start;
	gap: 6px;
	padding: 0 12px 8px;
	font-size: 0.85em;
	font-weight: 600;
}

@media (hover: hover) {
	.notification:hover, .notification:focus-visible {
		.veil, .notificationLabel { opacity: 1; }
	}
}

// Without hover (phones, the drawer) there is no veil: the card stays legible
// and tapping it opens notifications.

.widgets {
	position: relative;
	min-height: 0;
	// Fills down to the collapsed sheet; scrolls inside.
	margin: 4px var(--sb-pad) 0;
	border-radius: 12px;
	overflow: hidden;
}

.widgetsScroll {
	height: 100%;
	overflow: auto;
	overscroll-behavior: contain;
	scrollbar-width: none;
	// Fade widgets out gradually as they pass under the collapsed sheet.
	mask-image: linear-gradient(to bottom, transparent, #000 16px, #000 calc(100% - var(--sb-sheet-collapsed) - 40px), rgb(0 0 0 / 0.55) calc(100% - var(--sb-sheet-collapsed) + 8px), rgb(0 0 0 / 0.15) calc(100% - 40px), transparent);
}

// End padding: the last widget must clear the collapsed sheet and the blur.
.widgetsInner {
	padding: 12px 0 calc(var(--sb-sheet-collapsed) + 24px);
}

.edge {
	position: absolute;
	left: 0;
	right: 0;
	pointer-events: none;
	z-index: 1;
}

.edgeTop { top: 0; height: 20px; }
// Spans the sheet and a little above it, so blur builds up gradually rather than at a line.
.edgeBottom { bottom: 0; height: calc(var(--sb-sheet-collapsed) + 56px); }

.sheetIsland {
	position: absolute;
	// On the translucent drawer, blurred content behind would show through as
	// colour blobs around the dial; settle the sheet onto the nav colour.
	// An eased tint (not a linear ramp to an edge) so the boundary has no visible line.
	background: linear-gradient(to bottom,
		color-mix(in srgb, var(--MI_THEME-navBg) 0%, transparent) 0%,
		color-mix(in srgb, var(--MI_THEME-navBg) 6%, transparent) 18%,
		color-mix(in srgb, var(--MI_THEME-navBg) 20%, transparent) 34%,
		color-mix(in srgb, var(--MI_THEME-navBg) 42%, transparent) 50%,
		color-mix(in srgb, var(--MI_THEME-navBg) 66%, transparent) 66%,
		color-mix(in srgb, var(--MI_THEME-navBg) 86%, transparent) 82%,
		var(--MI_THEME-navBg) 100%);
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 2;
	display: block;
}

@media (prefers-reduced-motion: reduce) {
	.veil, .notificationLabel { transition: none; }
}
</style>
