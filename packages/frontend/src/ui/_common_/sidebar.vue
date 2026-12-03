<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
Shared sidebar for desktop and the mobile drawer. Vue only composes sibling
containers: the Mün islands own the head, the destination list, every blur and
the bottom sheet/dial; Vue keeps the latest notification and the widgets, which
are existing Vue components.
-->
<template>
<div :class="[$style.root, { [$style.drawer]: props.asDrawer }]">
	<MunIsland :class="$style.headIsland" :load="loadHead" :inputs="headInputs" :services="headServices" @error="report"/>

	<button
		v-if="latest && unread"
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
	
	<MunIsland :class="$style.listIsland" :load="loadList" :inputs="listInputs" :services="openServices" @error="report"/>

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
import type { SidebarHeadServices, SidebarItem, SidebarSheetServices, SidebarOpenServices } from '@/hybrid/sidebar.js';
import MunIsland from '@/components/MunIsland.vue';
import MkNotification from '@/components/MkNotification.vue';
import XWidgets from '@/ui/_common_/widgets.vue';
import * as os from '@/os.js';
import { getSidebarListKeys, getSidebarTabKeys, navbarItemDef, sidebarSheetKeys, sidebarTabSlots } from '@/navbar.js';
import { miLocalStorage } from '@/local-storage.js';
import { instance } from '@/instance.js';
import { i18n } from '@/i18n.js';
import { host } from '@@/js/config.js';
import { prefer } from '@/preferences.js';
import { $i } from '@/i.js';
import { getAccountMenu } from '@/accounts.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { useStream } from '@/stream.js';
import { useRouter } from '@/router.js';

const props = defineProps<{ asDrawer?: boolean }>();
const emit = defineEmits<{ (ev: 'navigate'): void }>();

const OPEN_NOTIFICATIONS = i18n.ts.openNotifications;

const router = useRouter();
const report = (error: unknown) => console.error('Sidebar island failed', error);

const loadHead = () => import('@/hybrid/sidebar.js').then(m => m.sidebarHead);
const loadList = () => import('@/hybrid/sidebar.js').then(m => m.sidebarList);
const loadSheet = () => import('@/hybrid/sidebar.js').then(m => m.sidebarSheet);
const loadBlur = () => import('@/hybrid/sidebar.js').then(m => m.sidebarBlur);

const animated = computed(() => prefer.s.animation);
const veilInputs = computed(() => Object.freeze({ kind: 'veil' as const, animated: animated.value }));
const topInputs = computed(() => Object.freeze({ kind: 'top' as const, animated: animated.value }));
const bottomInputs = computed(() => Object.freeze({ kind: 'bottom' as const, animated: animated.value }));

// ---- Destinations ----
// Everything except the timeline opens as a window (a bottom sheet on phones),
// so the timeline below always stays in place.
const special: Record<string, { title: string; icon: string; to?: string; show?: () => boolean; run?: (anchor: HTMLElement) => void }> = {
	home: { title: i18n.ts.timeline, icon: 'ti ti-home', run: () => { router.push('/'); emit('navigate'); } },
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
	if (s) return s.show && !s.show() ? null : { key, title: s.title, icon: s.icon, active: key === 'home' && router.currentRoute.value.path === '/' };
	const def = navbarItemDef[key];
	// navbarItemDef is reactive, so its computed refs arrive already unwrapped.
	if (def == null || unref(def.show) === false) return null;
	return { key, title: def.title, icon: def.icon, indicated: unref(def.indicated) ?? false, badge: unref(def.indicateValue) || undefined, active: def.to != null && router.currentRoute.value.path === def.to };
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
		os.popupMenu(items, anchor);
	},
	compose() { void os.post(); emit('navigate'); },
	editTabs,
};

// ---- Tab bar (customizable, per device) ----
const TABS_KEY = 'miux:sidebarTabs' as const;
const readTabs = (): string[] | null => { try { return JSON.parse(miLocalStorage.getItem(TABS_KEY) ?? 'null'); } catch { return null; } };
const tabKeys = ref(getSidebarTabKeys(readTabs()));
function setTabs(keys: string[]) {
	tabKeys.value = getSidebarTabKeys(keys);
	miLocalStorage.setItem(TABS_KEY, JSON.stringify(tabKeys.value));
}
function editTabs(anchor: HTMLElement) {
	const candidates = ['home', ...Object.keys(navbarItemDef)].filter(key => describe(key) != null);
	os.popupMenu([
		{ type: 'label', text: i18n.ts.editNavbar },
		...candidates.map(key => {
			const item = describe(key)!;
			const on = tabKeys.value.includes(key);
			return {
				type: 'button' as const, icon: item.icon, text: item.title, active: on,
				action: () => {
					if (on) setTabs(tabKeys.value.filter(k => k !== key));
					else if (tabKeys.value.length < sidebarTabSlots) setTabs([...tabKeys.value, key]);
					else setTabs([...tabKeys.value.slice(0, -1), key]);
				},
			};
		}),
		{ type: 'divider' },
		{ type: 'button', icon: 'ti ti-reload', text: i18n.ts.default, action: () => setTabs([]) },
	], anchor);
}

const headInputs = computed(() => Object.freeze({
	account: Object.freeze({ name: $i?.name ?? $i?.username ?? '', username: $i?.username ?? '', avatarUrl: $i?.avatarUrl ?? null }),
	instanceName: instance.name ?? host,
	host,
	tabs: Object.freeze(tabKeys.value.map(describe).filter((x): x is SidebarItem => x != null)),
	text: Object.freeze({ account: i18n.ts.accounts, tabs: i18n.ts.navbar, edit: i18n.ts.editNavbar, note: i18n.ts.note }),
}));

const listKeys = getSidebarListKeys();
const listInputs = computed(() => Object.freeze({
	label: i18n.ts.navbar,
	items: Object.freeze(listKeys.map(describe).filter((x): x is SidebarItem => x != null)),
}));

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
// The bell lives in the tab bar; the card is only a nudge while something is unread.
const unread = computed(() => $i?.hasUnreadNotification === true);
function openNotifications() {
	os.openDestination('/my/notifications');
	emit('navigate');
}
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
	grid-template-rows: auto auto auto auto 1fr;
	align-content: start;
	width: 300px;
	height: 100%;
	box-sizing: border-box;
	// The bottom padding reserves the collapsed sheet so widgets never sit under it.
	padding: env(safe-area-inset-top) 0 calc(var(--sb-sheet-collapsed) + 12px) env(safe-area-inset-left);
	background: var(--MI_THEME-navBg);
	color: var(--MI_THEME-navFg, var(--MI_THEME-fg));
	overflow: hidden;
}

.drawer {
	width: min(86vw, 320px);
	background: transparent;
}

.headIsland, .listIsland {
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


.notificationBody {
	pointer-events: none;
	// A glance, not the full card: shrink it and clip to two lines' worth.
	zoom: 0.8;
	max-height: 64px;
	overflow: hidden;
	mask-image: linear-gradient(to bottom, #000 70%, transparent);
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

// Without hover (phones, the drawer) the blurred label stays visible.
@media (hover: none) {
	.veil, .notificationLabel { opacity: 1; }
	.notificationLabel { color: var(--MI_THEME-accent); }
}

.widgets {
	position: relative;
	min-height: 0;
	// Height-limited: widgets are a glance, not a second column.
	max-height: min(38dvh, 320px);
	margin: 4px var(--sb-pad) 0;
	border-radius: 12px;
	overflow: hidden;
}

.widgetsScroll {
	height: 100%;
	overflow: auto;
	overscroll-behavior: contain;
	scrollbar-width: none;
	mask-image: linear-gradient(to bottom, transparent, #000 16px, #000 calc(100% - 24px), transparent);
}

// End padding: the last widget must clear the collapsed sheet and the blur.
.widgetsInner {
	padding: 12px 0 24px;
}

.edge {
	position: absolute;
	left: 0;
	right: 0;
	pointer-events: none;
	z-index: 1;
}

.edgeTop { top: 0; height: 20px; }
.edgeBottom { bottom: 0; height: 28px; }

.sheetIsland {
	position: absolute;
	background: none;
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
