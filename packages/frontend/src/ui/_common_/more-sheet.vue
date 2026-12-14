<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- Thin host for the native More sheet; mounted only while the sheet is showing. -->
<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { computed, onUnmounted } from 'vue';
import type { MoreSheetHandle, MoreSheetServices } from '@/hybrid/more-sheet.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { mainRouter } from '@/router.js';
import { mobileSection } from '@/utility/mobile-section.js';
import { accountSnapshot, allDestinationKeys, destinationGrouper, editSlots, isTimelinePath, openAccountMenu, openDestination, showSection, slotKeys } from './shell-navigation.js';

const emit = defineEmits<{ (ev: 'closed'): void }>();

// Always reachable from the toolbar itself, so not repeated here unless pinned.
const TOOLBAR_KEYS = ['search', 'notifications', 'more'];

let handle: MoreSheetHandle | null = null;

const load = () => import('@/hybrid/more-sheet.js').then(m => m.moreSheetIsland);
const inputs = computed(() => {
	const path = mainRouter.currentRoute.value.path;
	const used = new Set<string>(['more']);
	const group = destinationGrouper(path, used);
	const slots = group(slotKeys.value);
	for (const key of TOOLBAR_KEYS) used.add(key);
	return Object.freeze({
		account: accountSnapshot(),
		slots,
		destinations: group(allDestinationKeys()),
		widgetsActive: isTimelinePath(path) && mobileSection.value === 'widgets',
		animated: prefer.s.animation,
		text: Object.freeze({
			title: i18n.ts.menu,
			account: i18n.ts.account,
			pinned: i18n.ts.favorites,
			edit: i18n.ts.edit,
			widgets: i18n.ts.widgets,
			all: i18n.ts.other,
			close: i18n.ts.close,
			unread: i18n.ts.unread,
		}),
	});
});

const services: MoreSheetServices = Object.freeze({
	open: (key: string, anchor: HTMLElement) => { openDestination(key, anchor); },
	widgets: () => showSection('widgets'),
	accountMenu: openAccountMenu,
	editSlots,
	closed: () => emit('closed'),
	ready: (h: MoreSheetHandle) => { handle = h; },
});

/** Dismisses with motion; the host unmounts once `closed` is emitted. */
function close() {
	if (handle) void handle.close();
	else emit('closed');
}

// A route change from inside or outside the sheet (e.g. a notification tap) dismisses it.
mainRouter.on('change', close);
onUnmounted(() => { mainRouter.off('change', close); });

defineExpose({ close });

function report(error: unknown) {
	console.error(error);
	emit('closed');
}
</script>
