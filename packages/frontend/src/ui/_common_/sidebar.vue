<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :class="[$style.host, { [$style.rail]: rail, [$style.drawer]: asDrawer }]" :inputs="inputs" :services="services" :load="load" @error="report"/>
</template>

<script lang="ts" setup>
import { computed, ref, unref } from 'vue';
import type { SidebarInputs, SidebarItem, SidebarServices } from '@/hybrid/sidebar.js';
import MunIsland from '@/components/MunIsland.vue';
import { mobileSection } from '@/utility/mobile-section.js';
import { identityServices } from '@/utility/identity-services.js';
import * as os from '@/os.js';
import { miLocalStorage } from '@/local-storage.js';
import { getSidebarListKeys, navbarItemDef, sidebarSheetKeys } from '@/navbar.js';
import { i18n } from '@/i18n.js';
import { host } from '@@/js/config.js';
import { prefer } from '@/preferences.js';
import { $i } from '@/i.js';
import { getAccountMenu } from '@/accounts.js';
import { shellTier } from '@/utility/shell-tier.js';
import { mainRouter, useRouter } from '@/router.js';

const props = withDefaults(defineProps<{ asDrawer?: boolean; widgetsVisible?: boolean }>(), { widgetsVisible: undefined });
const emit = defineEmits<{ navigate: []; widgets: [] }>();
const router = useRouter();
const report = (error: unknown) => console.error('Sidebar failed', error);
const load = () => import('@/hybrid/sidebar.js').then(m => m.sidebar);

// ---- Destinations ----
// Places navigate the main router, so the URL, Back, reload and aria-current
// all name the place. The host decides what navigation means: 구름 turns it
// into a page window through mainRouter.navHook; the universal shell keeps the
// timeline alive in the page cache. Shift-click asks for a window explicitly.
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

// The real path, not currentRoute.path (a route pattern such as /@:acct).
const pathOf = (fullPath: string) => fullPath.split(/[?#]/)[0];
const here = ref(pathOf(router.getCurrentFullPath()));
router.useListener('change', () => { here.value = pathOf(router.getCurrentFullPath()); });

// A place stays current on its sub-pages (/settings/profile marks Settings).
function isHere(to: string) {
	return here.value === to || here.value.startsWith(to.endsWith('/') ? to : to + '/');
}

function describe(key: string): SidebarItem | null {
	const s = special[key];
	if (s) return s.show && !s.show() ? null : Object.freeze({ key, title: s.title, icon: s.icon, href: s.to, active: s.to != null && isHere(s.to) });
	const def = navbarItemDef[key];
	// navbarItemDef is reactive, so its computed refs arrive already unwrapped.
	if (def == null || unref(def.show) === false) return null;
	return Object.freeze({ key, count: unref(def.indicateValue), title: def.title, icon: def.icon, href: def.to, indicated: unref(def.indicated) ?? false, active: def.to != null && isHere(def.to) });
}

// navbarItemDef actions anchor their popups to ev.currentTarget.
function open(key: string, anchor: HTMLElement, inWindow = false) {
	const s = special[key];
	const def = navbarItemDef[key];
	if (s?.run) { s.run(anchor); return; }
	const to = key === 'home' ? '/' : s?.to ?? def?.to;
	if (to != null) {
		if (inWindow) os.pageWindow(to);
		else mainRouter.pushByPath(to);
		emit('navigate');
		return;
	}
	def?.action?.({ currentTarget: anchor, target: anchor } as unknown as PointerEvent);
}

const services = Object.freeze<SidebarServices>({
	open,
	close: () => emit('navigate'),
	widgets: () => emit('widgets'),
	// The host's page landmark (universal/deck/zen/visitor all use #MI-main). The
	// hash is not written: Nirax would read it as navigation.
	skip: () => window.document.getElementById('MI-main')?.focus({ preventScroll: true }),
	async accountMenu(anchor) {
		const items = await getAccountMenu({ withExtraOperation: true });
		// How this device shows Misutgaru is a preference, not a place, so it lives
		// here beside "edit navbar" rather than among the destinations.
		const switchUi = navbarItemDef.ui;
		os.popupMenu([...items, { type: 'divider' }, {
			type: 'button', icon: switchUi.icon, text: switchUi.title,
			action: () => switchUi.action?.({ currentTarget: anchor, target: anchor } as unknown as PointerEvent),
		}, { type: 'button', icon: 'ti ti-apps', text: i18n.ts.editNavbar, action: () => editSlots(anchor) }], anchor);
	},
	compose() { void os.post(); emit('navigate'); },
	// Home is the one destination that replaces the main view instead of opening a window.
	home() { mobileSection.value = 'timeline'; mainRouter.push('/'); emit('navigate'); },
	editSlots,
});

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

const rail = computed(() => !props.asDrawer && shellTier.value === 'rail');

const inputs = computed<SidebarInputs>(() => {
	const used = new Set<string>();

	function group(keys: readonly string[]) {
		const items: SidebarItem[] = [];
		for (const key of keys) {
			if (used.has(key)) continue;
			const item = describe(key);
			if (item) {
				used.add(key);
				items.push(item);
			}
		}
		return Object.freeze(items);
	}

	const slots = group(slotKeys.value);
	const primary = group(['search', 'notifications']);
	return Object.freeze({
		account: $i ? Object.freeze({
			name: $i.name || $i.username, username: $i.username, host,
			avatarUrl: identityServices.avatarUrl($i),
		}) : null,
		rail: rail.value,
		drawer: !!props.asDrawer,
		blur: prefer.s.useBlurEffect,
		widgetsVisible: props.widgetsVisible,
		homeActive: here.value === '/timeline' || here.value === '/',
		primary, slots, secondary: group(sidebarSheetKeys),
		text: Object.freeze({
			account: i18n.ts.accounts, home: i18n.ts.home, note: i18n.ts.note,
			navbar: i18n.ts.navbar, edit: i18n.ts.editNavbar, pinned: i18n.ts.pinned,
			widgets: i18n.ts.widgets, close: i18n.ts.close, unread: i18n.ts.unread,
			skip: i18n.ts.skipToMainContent,
		}),
	});
});
</script>

<style module lang="scss">
.host {
	box-sizing: border-box;
	// Grows with the text size (17.75rem is 248px at the default 14px) so labels
	// keep whole words at large text, but never takes more than a third of the window.
	width: calc(clamp(248px, 17.75rem, 33vw) + env(safe-area-inset-left, 0px));
	padding: 8px 4px 8px calc(10px + env(safe-area-inset-left, 0px));
	flex: none;
	height: 100%;
}
// Width follows the same tier as the rail layout inside (utility/shell-tier.ts).
.rail { width: calc(clamp(86px, 6.125rem, 14vw) + env(safe-area-inset-left, 0px)); }
.drawer {
	width: min(90vw, 336px);
	padding: env(safe-area-inset-top) 0 0 env(safe-area-inset-left);
}
</style>
