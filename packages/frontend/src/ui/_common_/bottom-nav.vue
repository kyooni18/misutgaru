<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- Thin host for the compact-tier toolbar. Routing and unread state stay here;
     the island only renders frozen snapshots. Menu opens the shell's sidebar drawer. -->
<template>
<MunIsland ref="hostEl" :load="load" :inputs="inputs" :services="services" :style="{ '--tabs': inputs.items.length }" @error="report"/>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, useTemplateRef } from 'vue';
import type { BottomNavItem, BottomNavKey, BottomNavServices } from '@/hybrid/bottom-nav.js';
import MunIsland from '@/components/MunIsland.vue';
import * as os from '@/os.js';
import { $i } from '@/i.js';
import { i18n } from '@/i18n.js';
import { mainRouter } from '@/router.js';
import { describeDestination, goHome, openDestination, showSection, timelineSection } from './shell-navigation.js';

const props = defineProps<{ menuOpen: boolean }>();
const emit = defineEmits<{ (ev: 'menu', open: boolean): void }>();

const load = () => import('@/hybrid/bottom-nav.js').then(m => m.bottomNav);
const inputs = computed(() => {
	const path = mainRouter.currentRoute.value.path;
	const search = describeDestination('search', path);
	const notifications = describeDestination('notifications', path);
	const items: BottomNavItem[] = [
		{ key: 'home', title: i18n.ts.home, icon: 'ti ti-home', active: timelineSection(path) === 'timeline' && !props.menuOpen },
		{ key: 'search', title: i18n.ts.search, icon: 'ti ti-search', active: search?.active && !props.menuOpen },
	];
	if ($i) {
		items.push({ key: 'compose', title: i18n.ts.note, icon: 'ti ti-pencil' });
		items.push({
			key: 'notifications', title: i18n.ts.notifications, icon: 'ti ti-bell',
			active: notifications?.active && !props.menuOpen,
			indicated: notifications?.indicated ?? false, count: notifications?.count,
		});
	}
	items.push({ key: 'more', title: i18n.ts.menu, icon: 'ti ti-menu-2', active: props.menuOpen });
	return Object.freeze({
		items: Object.freeze(items.map(item => Object.freeze(item))),
		label: i18n.ts.navbar,
		unread: i18n.ts.unread,
	});
});

const services: BottomNavServices = Object.freeze({
	select(key: BottomNavKey, anchor: HTMLElement) {
		emit('menu', key === 'more' && !props.menuOpen);
		if (key === 'more') return;
		if (key === 'home') goHome();
		else if (key === 'search') openDestination('search', anchor);
		else if (key === 'compose') void os.post();
		else showSection('notifications');
	},
});

// Fixed overlays (toasts, the stream indicator) sit above the toolbar.
const hostEl = useTemplateRef<{ $el?: Element }>('hostEl');
let observer: ResizeObserver | null = null;
onMounted(() => {
	// Warm the drawer chunk on compact screens so the first slide has content.
	void import('@/hybrid/sidebar.js').catch(report);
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
