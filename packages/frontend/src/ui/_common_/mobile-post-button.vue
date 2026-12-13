<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { MobilePostButtonServices } from '@/hybrid/mobile-post-button.js';
import MunIsland from '@/components/MunIsland.vue';
import * as os from '@/os.js';
import { mobileSection } from '@/utility/mobile-section.js';
import { $i } from '@/i.js';
import { prefer } from '@/preferences.js';
import { i18n } from '@/i18n.js';

const props = defineProps<{ dock?: boolean }>();

// Keep the end of the feed clear of the floating button.
window.document.body.style.setProperty('--MI-minBottomSpacing', 'var(--MI-minBottomSpacingMobile)');
onUnmounted(() => {
	window.document.body.style.setProperty('--MI-minBottomSpacing', '0px');
});

// Tuck the button away while reading down the feed, bring it back as soon as the user scrolls up.
const tucked = ref(false);
const lastScrollTops = new WeakMap<EventTarget, number>();
const THRESHOLD = 8;

function onScroll(ev: Event) {
	const target = ev.target;
	if (props.dock || !(target instanceof HTMLElement) || !target.matches('._pageScrollable, ._pageScrollableReversed')) return;
	const top = target.scrollTop;
	const last = lastScrollTops.get(target);
	if (last == null) {
		lastScrollTops.set(target, top);
		return;
	}
	if (Math.abs(top - last) < THRESHOLD) return;
	lastScrollTops.set(target, top);
	// Near the top there's nothing to read past, so keep it visible.
	tucked.value = top > last && top > 120;
}

onMounted(() => {
	window.document.addEventListener('scroll', onScroll, { capture: true, passive: true });
});
onUnmounted(() => {
	window.document.removeEventListener('scroll', onScroll, { capture: true });
});

const load = () => import('@/hybrid/mobile-post-button.js').then(m => m.mobilePostButton);
const inputs = computed(() => {
	const unread = !!$i?.hasUnreadNotification;
	return Object.freeze({
		dock: !!props.dock, section: mobileSection.value, blur: prefer.s.useBlurEffect,
		tucked: tucked.value, label: i18n.ts.note, animation: prefer.s.animation,
		destinations: Object.freeze([
			Object.freeze({ key: 'timeline' as const, label: i18n.ts.timeline, icon: 'ti ti-home' }),
			Object.freeze({ key: 'notifications' as const, label: unread ? i18n.ts.notifications + ', ' + i18n.ts.unread : i18n.ts.notifications, icon: 'ti ti-bell', unread }),
			Object.freeze({ key: 'widgets' as const, label: i18n.ts.widgets, icon: 'ti ti-apps' }),
		]),
	});
});
const services: MobilePostButtonServices = Object.freeze<MobilePostButtonServices>({
	select(section) { mobileSection.value = section; },
	post: () => { os.post(); },
});

function report(error: unknown) {
	console.error(error);
}
</script>
