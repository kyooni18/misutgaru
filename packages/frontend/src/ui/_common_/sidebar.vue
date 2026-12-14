<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland ref="island" :class="[$style.host, { [$style.drawer]: asDrawer }]" :inputs="inputs" :services="services" :load="load" @error="report"/>
</template>

<script lang="ts" setup>
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { flipLayout } from './sidebar-flip.js';
import type { SidebarInputs, SidebarServices } from '@/hybrid/sidebar.js';
import MunIsland from '@/components/MunIsland.vue';
import * as os from '@/os.js';
import { sidebarSheetKeys } from '@/navbar.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { store } from '@/store.js';
import { shellTier } from '@/utility/shell-tier.js';
import { useRouter } from '@/router.js';
import { accountSnapshot, destinationGrouper, editSlots, goHome, openAccountMenu, openDestination, slotKeys, timelineSection } from './shell-navigation.js';

const props = withDefaults(defineProps<{ asDrawer?: boolean; widgetsVisible?: boolean }>(), { widgetsVisible: undefined });
const emit = defineEmits<{ navigate: []; widgets: [] }>();
const router = useRouter();
const railExpanded = ref(false);
const report = (error: unknown) => console.error('Sidebar failed', error);
const load = () => import('@/hybrid/sidebar.js').then(m => m.sidebar);

const services = Object.freeze<SidebarServices>({
	open(key, anchor) { if (openDestination(key, anchor)) emit('navigate'); },
	close: () => emit('navigate'),
	widgets: () => emit('widgets'),
	accountMenu: openAccountMenu,
	compose() { void os.post(); emit('navigate'); },
	home() { goHome(); emit('navigate'); },
	editSlots,
	toggleRail() {
		// Mid-width windows default to the rail; expanding there lasts for the session.
		if (shellTier.value === 'rail') railExpanded.value = !railExpanded.value;
		else store.set('menuDisplay', store.s.menuDisplay === 'sideIcon' ? 'sideFull' : 'sideIcon');
	},
});

const island = useTemplateRef<{ $el: Element } | null>('island');
const rail = computed(() => !props.asDrawer && (shellTier.value === 'rail' ? !railExpanded.value : store.r.menuDisplay.value === 'sideIcon'));
// Icons, labels and the brand glide from their rail places to their full ones
// (and back) while the frame springs its width, instead of jumping.
watch(rail, () => {
	const root = (island.value?.$el as HTMLElement | undefined) ?? null;
	if (root == null || !prefer.s.animation) return;
	const play = flipLayout(root);
	void nextTick(() => requestAnimationFrame(play));
}, { flush: 'pre' });

const inputs = computed<SidebarInputs>(() => {
	const path = router.currentRoute.value.path;
	const section = timelineSection(path);
	const group = destinationGrouper(path);
	const slots = group(slotKeys.value);
	const primary = group(['search', 'notifications']);
	return Object.freeze({
		account: accountSnapshot(),
		rail: rail.value,
		collapsible: !props.asDrawer && shellTier.value !== 'compact',
		drawer: !!props.asDrawer,
		blur: !props.asDrawer && prefer.s.useBlurEffect,
		widgetsVisible: props.widgetsVisible,
		homeActive: section === 'timeline',
		widgetsActive: section === 'widgets',
		primary, slots, secondary: group(sidebarSheetKeys),
		text: Object.freeze({
			account: i18n.ts.accounts, home: i18n.ts.home, note: i18n.ts.note,
			navbar: i18n.ts.navbar, edit: i18n.ts.editNavbar, pinned: i18n.ts.favorites,
			widgets: i18n.ts.widgets, close: i18n.ts.close, unread: i18n.ts.unread,
			expand: i18n.ts.expandNavbar, collapse: i18n.ts.collapseNavbar,
		}),
	});
});
</script>

<style module lang="scss">
.host {
	box-sizing: border-box;
	// The Mün view animates its own width between rail (86px) and full (248px).
	width: auto;
	padding-inline-start: env(safe-area-inset-left, 0px);
	flex: none;
	height: 100%;
}
.drawer {
	width: min(90vw, 336px);
	padding: env(safe-area-inset-top) 0 0 env(safe-area-inset-left);
}
</style>
