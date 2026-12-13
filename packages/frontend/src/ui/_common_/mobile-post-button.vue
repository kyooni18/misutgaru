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
import { i18n } from '@/i18n.js';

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
	if (!(target instanceof HTMLElement)) return;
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
const inputs = computed(() => Object.freeze({ tucked: tucked.value, label: i18n.ts.note }));
const services: MobilePostButtonServices = Object.freeze({
	post: () => { os.post(); },
});

function report(error: unknown) {
	console.error(error);
}
</script>
