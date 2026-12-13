<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :class="[$style.host, { [$style.drawer]: asDrawer }]" :inputs="inputs" :services="services" :load="load" @error="report"/>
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
	if (s) return s.show && !s.show() ? null : Object.freeze({ key, title: s.title, icon: s.icon });
	const def = navbarItemDef[key];
	// navbarItemDef is reactive, so its computed refs arrive already unwrapped.
	if (def == null || unref(def.show) === false) return null;
	return Object.freeze({ key, count: unref(def.indicateValue), title: def.title, icon: def.icon, indicated: unref(def.indicated) ?? false, active: def.to != null && router.currentRoute.value.path === def.to });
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

const services = Object.freeze<SidebarServices>({
	open,
	close: () => emit('navigate'),
	widgets: () => emit('widgets'),
	async accountMenu(anchor) {
		const items = await getAccountMenu({ withExtraOperation: true });
		// Retain the account-menu shortcut in addition to the visible edit button.
		os.popupMenu([...items, { type: 'divider' }, { type: 'button', icon: 'ti ti-apps', text: i18n.ts.editNavbar, action: () => editSlots(anchor) }], anchor);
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
		rail: !props.asDrawer && shellTier.value === 'rail',
		drawer: !!props.asDrawer,
		blur: prefer.s.useBlurEffect,
		widgetsVisible: props.widgetsVisible,
		homeActive: router.currentRoute.value.path === '/timeline' || router.currentRoute.value.path === '/',
		primary, slots, secondary: group(sidebarSheetKeys),
		text: Object.freeze({
			account: i18n.ts.accounts, home: i18n.ts.home, note: i18n.ts.note,
			navbar: i18n.ts.navbar, edit: i18n.ts.editNavbar, pinned: i18n.ts.pinned,
			widgets: i18n.ts.widgets, close: i18n.ts.close, unread: i18n.ts.unread,
		}),
	});
});
</script>

<style module lang="scss">
.host {
	box-sizing: border-box;
	width: calc(248px + env(safe-area-inset-left, 0px));
	padding: 8px 4px 8px calc(10px + env(safe-area-inset-left, 0px));
	flex: none;
	height: 100%;
	@media (max-width: 1279px) { width: calc(86px + env(safe-area-inset-left, 0px)); }
}
.drawer {
	width: min(90vw, 336px);
	padding: env(safe-area-inset-top) 0 0 env(safe-area-inset-left);
}
</style>
