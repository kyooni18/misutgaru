<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div ref="rootEl">
	<div ref="headerEl" :class="$style.header">
		<MunIsland v-if="headerBlur && headerHeight !== '0'" :class="$style.headerBlur" :load="loadHeaderBlur" :inputs="headerBlurInputs"/>
		<slot name="header"></slot>
	</div>
	<div
		:class="$style.body"
		:data-sticky-container-header-height="headerHeight"
		:data-sticky-container-footer-height="footerHeight"
	>
		<slot></slot>
	</div>
	<div ref="footerEl" :class="$style.footer">
		<slot name="footer"></slot>
	</div>
</div>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, provide, inject, ref, watch, useTemplateRef } from 'vue';
import { getScrollContainer } from '@@/js/scroll.js';
import { DI } from '@/di.js';
import MunIsland from '@/components/MunIsland.vue';

const rootEl = useTemplateRef('rootEl');
const headerEl = useTemplateRef('headerEl');
const footerEl = useTemplateRef('footerEl');

const headerHeight = ref<string | undefined>();
const childStickyTop = ref(0);
const parentStickyTop = inject(DI.currentStickyTop, ref(0));
provide(DI.currentStickyTop, childStickyTop);

// In a floating sheet the outermost header has no fill, so content scrolling
// under it gets frosted instead of showing through.
const headerBlur = inject(DI.floatingSheet, false) && parentStickyTop.value === 0;
const loadHeaderBlur = () => import('@/hybrid/popup-blur.js').then(m => m.headerBlur);
// Only while something is scrolled under the header: at rest the feather
// below it would blur the top of the page.
const scrolled = ref(false);
const headerBlurInputs = computed(() => Object.freeze({ amount: scrolled.value ? 1 : 0 }));
let scroller: HTMLElement | null = null;
const onScroll = () => { scrolled.value = (scroller?.scrollTop ?? 0) > 0; };

const footerHeight = ref<string | undefined>();
const childStickyBottom = ref(0);
const parentStickyBottom = inject(DI.currentStickyBottom, ref(0));
provide(DI.currentStickyBottom, childStickyBottom);

const calc = () => {
	// コンポーネントが表示されてないけどKeepAliveで残ってる場合などは null になる
	if (headerEl.value != null) {
		childStickyTop.value = parentStickyTop.value + headerEl.value.offsetHeight;
		headerHeight.value = headerEl.value.offsetHeight.toString();
	}

	// コンポーネントが表示されてないけどKeepAliveで残ってる場合などは null になる
	if (footerEl.value != null) {
		childStickyBottom.value = parentStickyBottom.value + footerEl.value.offsetHeight;
		footerHeight.value = footerEl.value.offsetHeight.toString();
	}
};

const observer = new ResizeObserver(() => {
	window.setTimeout(() => {
		calc();
	}, 100);
});

onMounted(() => {
	calc();

	if (headerBlur) {
		scroller = getScrollContainer(rootEl.value);
		scroller?.addEventListener('scroll', onScroll, { passive: true });
		onScroll();
	}

	watch([parentStickyTop, parentStickyBottom], calc);

	if (headerEl.value != null) {
		observer.observe(headerEl.value);
	}

	if (footerEl.value != null) {
		observer.observe(footerEl.value);
	}
});

onUnmounted(() => {
	observer.disconnect();
	scroller?.removeEventListener('scroll', onScroll);
});

defineExpose({
	rootEl,
});
</script>

<style lang='scss' module>
.body {
	position: relative;
	z-index: 0;
	--MI-stickyTop: v-bind("childStickyTop + 'px'");
	--MI-stickyBottom: v-bind("childStickyBottom + 'px'");
}

.header {
	position: sticky;
	top: var(--MI-stickyTop, 0);
	z-index: 1;
}

.headerBlur {
	position: absolute;
	// Feathers past the header's bottom edge instead of ending in a line.
	inset: 0 0 -56px 0;
	z-index: -1;
	pointer-events: none;
}

.footer {
	position: sticky;
	bottom: var(--MI-stickyBottom, 0);
	z-index: 1;
}
</style>
