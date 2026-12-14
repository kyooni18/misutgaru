/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Shared destination model for the universal shell's sidebar (also the phone
// drawer) and compact toolbar. Vue-side only: islands receive frozen snapshots of these.
import { ref, unref } from 'vue';
import type { SidebarItem } from '@/hybrid/sidebar.js';
import * as os from '@/os.js';
import { miLocalStorage } from '@/local-storage.js';
import { getSidebarListKeys, navbarItemDef } from '@/navbar.js';
import { i18n } from '@/i18n.js';
import { host } from '@@/js/config.js';
import { $i } from '@/i.js';
import { getAccountMenu } from '@/accounts.js';
import { identityServices } from '@/utility/identity-services.js';
import { markMobileSection, mobileSection, showMobileSection } from '@/utility/mobile-section.js';
import { shellTier } from '@/utility/shell-tier.js';
import { mainRouter } from '@/router.js';

// Everything except the timeline opens as a window (a bottom sheet on phones),
// so the timeline below always stays in place.
const special: Record<string, { title: string; icon: string; to?: string; show?: () => boolean; run?: (anchor: HTMLElement) => void }> = {
	settings: { title: i18n.ts.settings, icon: 'ti ti-settings', to: '/settings' },
	controlPanel: { title: i18n.ts.controlPanel, icon: 'ti ti-dashboard', to: '/admin', show: () => $i != null && ($i.isAdmin || $i.isModerator) },
	more: {
		// Same name as the phone toolbar's button: both open every destination.
		title: i18n.ts.menu, icon: 'ti ti-grid-dots',
		run: async anchor => {
			const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkLaunchPad.vue').then(x => x.default), { anchorElement: anchor }, {
				closed: () => dispose(),
			});
		},
	},
};

export const isTimelinePath = (path: string) => path === '/' || path === '/timeline';

// Match the section rendered by timeline.vue, including restored history entries.
export function timelineSection(path: string) {
	if (!isTimelinePath(path)) return null;
	return shellTier.value === 'compact' ? mobileSection.value : 'timeline';
}

export function describeDestination(key: string, path = mainRouter.currentRoute.value.path): SidebarItem | null {
	const s = special[key];
	if (s) return s.show && !s.show() ? null : Object.freeze({ key, title: s.title, icon: s.icon, active: s.to != null && path === s.to });
	const def = navbarItemDef[key];
	// navbarItemDef is reactive, so its computed refs arrive already unwrapped.
	if (def == null || unref(def.show) === false) return null;
	const active = (def.to != null && path === def.to) || (key === 'notifications' && timelineSection(path) === 'notifications');
	return Object.freeze({ key, count: unref(def.indicateValue), title: def.title, icon: def.icon, indicated: unref(def.indicated) ?? false, active });
}

/** navbarItemDef actions anchor their popups to ev.currentTarget. Returns whether a window opened. */
export function openDestination(key: string, anchor: HTMLElement): boolean {
	const s = special[key];
	const def = navbarItemDef[key];
	if (s?.run) { s.run(anchor); return false; }
	const to = s?.to ?? def?.to;
	if (to != null) {
		os.openDestination(to);
		return true;
	}
	def?.action?.({ currentTarget: anchor, target: anchor } as unknown as PointerEvent);
	return false;
}

/**
 * Home returns to the timeline. From another phone section it restores the timeline where it was
 * left; on the timeline itself it scrolls back to the top.
 */
export function goHome() {
	if (isTimelinePath(mainRouter.currentRoute.value.path) && mobileSection.value !== 'timeline') {
		showMobileSection('timeline');
		return;
	}
	// NIRAX emits 'same' for the current path, which PageWithHeader turns into scroll-to-top.
	mainRouter.push('/');
	if (mobileSection.value !== 'timeline') markMobileSection('timeline');
}

/** Shows a phone section of the timeline page, from any route. */
export function showSection(section: 'notifications' | 'widgets') {
	if (isTimelinePath(mainRouter.currentRoute.value.path)) {
		showMobileSection(section);
		return;
	}
	mainRouter.push('/');
	markMobileSection(section);
}

export function accountSnapshot() {
	return $i ? Object.freeze({
		name: $i.name || $i.username, username: $i.username, host,
		avatarUrl: identityServices.avatarUrl($i),
	}) : null;
}

export async function openAccountMenu(anchor: HTMLElement) {
	const items = await getAccountMenu({ withExtraOperation: true });
	// Retain the account-menu shortcut in addition to the visible edit button.
	os.popupMenu([...items, { type: 'divider' }, { type: 'button', icon: 'ti ti-apps', text: i18n.ts.editNavbar, action: () => editSlots(anchor) }], anchor);
}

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
export const slotKeys = ref(storedSlots == null || validSlots(storedSlots).length === 0 ? defaultSlots() : validSlots(storedSlots));

// Unlike getSidebarListKeys, a shorter list stays short: removing a slot never re-adds the defaults.
function setSlots(keys: string[]) {
	slotKeys.value = validSlots(keys);
	miLocalStorage.setItem(SLOTS_KEY, JSON.stringify(slotKeys.value));
}

function resetSlots() {
	miLocalStorage.removeItem(SLOTS_KEY);
	slotKeys.value = defaultSlots();
}

export function editSlots(anchor: HTMLElement) {
	const candidates = Object.keys(navbarItemDef).filter(key => describeDestination(key) != null);
	os.popupMenu([
		{ type: 'label', text: i18n.ts.editNavbar },
		...candidates.map(key => {
			const item = describeDestination(key)!;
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

/** Collects destinations in order, skipping keys already used by an earlier group. */
export function destinationGrouper(path = mainRouter.currentRoute.value.path, used = new Set<string>()) {
	return (keys: readonly string[]) => {
		const items: SidebarItem[] = [];
		for (const key of keys) {
			if (used.has(key)) continue;
			const item = describeDestination(key, path);
			if (item) {
				used.add(key);
				items.push(item);
			}
		}
		return Object.freeze(items);
	};
}
