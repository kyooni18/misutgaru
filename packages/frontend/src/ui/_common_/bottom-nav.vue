<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- Thin host for the compact-tier toolbar. Routing, unread state and the
     More sheet stay here; the island only renders frozen snapshots. -->
<template>
<MunIsland ref="hostEl" :load="load" :inputs="inputs" :services="services" :style="{ '--tabs': inputs.items.length }" @error="report"/>
<XMoreSheet v-if="moreShowing" ref="sheet" @closed="onSheetClosed"/>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue';
import type { BottomNavItem, BottomNavKey, BottomNavServices } from '@/hybrid/bottom-nav.js';
import MunIsland from '@/components/MunIsland.vue';
import XMoreSheet from '@/ui/_common_/more-sheet.vue';
import * as os from '@/os.js';
import { $i } from '@/i.js';
import { i18n } from '@/i18n.js';
import { mainRouter } from '@/router.js';
import { mobileSection } from '@/utility/mobile-section.js';
import { describeDestination, goHome, isTimelinePath, openDestination, showSection } from './shell-navigation.js';

const moreShowing = ref(false);
const sheet = useTemplateRef<{ close(): void }>('sheet');

const load = () => import('@/hybrid/bottom-nav.js').then(m => m.bottomNav);
const inputs = computed(() => {
	const onTimeline = isTimelinePath(mainRouter.currentRoute.value.path);
	const notifications = describeDestination('notifications');
	const items: BottomNavItem[] = [
		{ key: 'home', title: i18n.ts.home, icon: 'ti ti-home', active: onTimeline && mobileSection.value === 'timeline' && !moreShowing.value },
		{ key: 'search', title: i18n.ts.search, icon: 'ti ti-search' },
	];
	if ($i) {
		items.push({ key: 'compose', title: i18n.ts.note, icon: 'ti ti-pencil' });
		items.push({
			key: 'notifications', title: i18n.ts.notifications, icon: 'ti ti-bell',
			active: onTimeline && mobileSection.value === 'notifications' && !moreShowing.value,
			indicated: notifications?.indicated ?? false, count: notifications?.count,
		});
	}
	items.push({ key: 'more', title: i18n.ts.other, icon: 'ti ti-menu-2', active: moreShowing.value });
	return Object.freeze({
		items: Object.freeze(items.map(item => Object.freeze(item))),
		label: i18n.ts.navbar,
		unread: i18n.ts.unread,
	});
});

const services: BottomNavServices = Object.freeze({
	select(key: BottomNavKey, anchor: HTMLElement) {
		if (key === 'more') {
			if (moreShowing.value) sheet.value?.close();
			else moreShowing.value = true;
			return;
		}
		sheet.value?.close();
		if (key === 'home') goHome();
		else if (key === 'search') openDestination('search', anchor);
		else if (key === 'compose') void os.post();
		else showSection('notifications');
	},
});

function onSheetClosed() {
	moreShowing.value = false;
}

defineExpose({ openMore: () => { moreShowing.value = true; } });

// Fixed overlays (toasts, the stream indicator) sit above the toolbar.
const hostEl = useTemplateRef<{ $el?: Element }>('hostEl');
let observer: ResizeObserver | null = null;
onMounted(() => {
	const el = hostEl.value?.$el;
	const set = (height: number) => window.document.body.style.setProperty('--MI-minBottomSpacing', `${Math.ceil(height)}px`);
	if (el instanceof HTMLElement) {
		set(el.offsetHeight);
		observer = new ResizeObserver(([entry]) => set(entry.borderBoxSize?.[0]?.blockSize ?? (entry.target as HTMLElement).offsetHeight));
		observer.observe(el);
	} else {
		window.document.body.style.setProperty('--MI-minBottomSpacing', 'calc(var(--MI-bottomNavHeight) + env(safe-area-inset-bottom, 0px))');
	}
});
onUnmounted(() => {
	observer?.disconnect();
	window.document.body.style.setProperty('--MI-minBottomSpacing', '0px');
});

function report(error: unknown) {
	console.error(error);
}
</script>
