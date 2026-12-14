<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div ref="rootEl" :class="reversed ? '_pageScrollableReversed' : '_pageScrollable'" :style="frameStyle">
	<MkStickyContainer>
		<template #header>
			<MkPageHeader v-if="prefer.s.showPageTabBarBottom && (props.tabs?.length ?? 0) > 0" v-bind="pageHeaderPropsWithoutTabs"/>
			<MkPageHeader v-else v-model:tab="tab" v-bind="pageHeaderProps"/>
		</template>
		<div :class="$style.body">
			<MkSwiper v-if="prefer.s.enableHorizontalSwipe && swipable && (props.tabs?.length ?? 1) > 1" v-model:tab="tab" :class="$style.swiper" :tabs="props.tabs ?? []">
				<slot></slot>
			</MkSwiper>
			<slot v-else></slot>
		</div>
		<template #footer>
			<slot name="footer"></slot>
			<MkTabs v-if="prefer.s.showPageTabBarBottom && (props.tabs?.length ?? 0) > 0" v-model:tab="tab" :tabs="props.tabs" :centered="true" :tabHighlightUpper="true" :blur="prefer.s.useBlurEffect"/>
		</template>
	</MkStickyContainer>
</div>
</template>

<script lang="ts" setup>
import { computed, inject, provide, shallowRef, useTemplateRef } from 'vue';
import type { PageSubTabs } from '@/types/page-sub-tabs.js';
import { scrollInContainer } from '@@/js/scroll.js';
import type { PageHeaderProps } from './MkPageHeader.vue';
import type { PageRole } from '@/page.js';
import { DI } from '@/di.js';
import { useScrollPositionKeeper } from '@/composables/use-scroll-position-keeper.js';
import MkSwiper from '@/components/MkSwiper.vue';
import { useRouter } from '@/router.js';
import { prefer } from '@/preferences.js';
import MkTabs from '@/components/MkTabs.vue';

const props = withDefaults(defineProps<PageHeaderProps & {
	reversed?: boolean;
	swipable?: boolean;
	/** Page frame: reading (40rem), form (45rem) or workspace (fluid). Falls back to the page metadata's role. */
	role?: PageRole;
}>(), {
	reversed: false,
	swipable: true,
	role: undefined,
});

const pageMetadata = inject(DI.pageMetadata, null);
provide(DI.pageSubTabs, shallowRef<PageSubTabs | null>(null));

// The frame is sized from the page container (via `_spacer` and max-inline-size),
// not the window, so deck columns and page windows get the same frame.
// --MI-pageFrame is the content width; --MI-pageFrameOuter adds the spacer padding
// so the header row lines up with the content. Unframed pages reset both, so a
// frame never leaks into a nested page.
const frameStyle = computed(() => {
	const role = props.role ?? pageMetadata?.value?.role;
	if (role === 'reading' || role === 'form') {
		return {
			'--MI-pageFrame': `var(--MI-pageFrame-${role})`,
			'--MI-pageFrameOuter': `calc(var(--MI-pageFrame-${role}) + 48px)`,
		};
	}
	return { '--MI-pageFrame': 'initial', '--MI-pageFrameOuter': 'initial' };
});

const pageHeaderProps = computed(() => {
	const { reversed, tab, role, ...rest } = props;
	return rest;
});

const pageHeaderPropsWithoutTabs = computed(() => {
	const { reversed, tabs, role, ...rest } = props;
	return rest;
});

const tab = defineModel<string>('tab');
const rootEl = useTemplateRef('rootEl');

useScrollPositionKeeper(rootEl);

const router = useRouter();

router.useListener('same', () => {
	scrollToTop();
});

function scrollToTop() {
	if (rootEl.value) scrollInContainer(rootEl.value, { top: 0, behavior: prefer.s.animation && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
}

defineExpose({
	scrollToTop,
});
</script>

<style lang="scss" module>
.body, .swiper {
	min-height: calc(100cqh - (var(--MI-stickyTop, 0px) + var(--MI-stickyBottom, 0px)));
}

.body {
	max-inline-size: var(--MI-pageFrameOuter, none);
	margin-inline: auto;
}
</style>
