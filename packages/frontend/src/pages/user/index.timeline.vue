<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div>
	<!-- While docked, the page header draws this row inside its own bar so its blur extends over it. -->
	<div ref="stripEl" :class="[$style.tab, docked && $style.docked]" :aria-hidden="docked || undefined" :inert="docked || undefined">
		<MkTab v-model="tab" :tabs="tabs"/>
	</div>
	<MkNotesTimeline v-if="tab === 'featured'" :noGap="true" :paginator="featuredPaginator" :pullToRefresh="false" :class="$style.tl"/>
	<MkNotesTimeline v-else :noGap="true" :paginator="notesPaginator" :pullToRefresh="false" :class="$style.tl"/>
</div>
</template>

<script lang="ts" setup>
import { ref, computed, markRaw, inject, watchEffect, onMounted, onUnmounted, useTemplateRef } from 'vue';
import { getScrollContainer } from '@@/js/scroll.js';
import * as Misskey from 'misskey-js';
import MkNotesTimeline from '@/components/MkNotesTimeline.vue';
import MkTab from '@/components/MkTab.vue';
import { i18n } from '@/i18n.js';
import { Paginator } from '@/utility/paginator.js';
import { DI } from '@/di.js';

const props = defineProps<{
	user: Misskey.entities.UserDetailed;
}>();

const tab = ref<'featured' | 'notes' | 'all' | 'files'>('all');

const tabs = computed(() => [
	{ key: 'featured', label: i18n.ts.featured },
	{ key: 'notes', label: i18n.ts.notes },
	{ key: 'all', label: i18n.ts.all },
	{ key: 'files', label: i18n.ts.withFiles },
]);

// The strip docks into the page header once it scrolls underneath it.
const subTabs = inject(DI.pageSubTabs, null);
const stickyTop = inject(DI.currentStickyTop, ref(0));
const stripEl = useTemplateRef('stripEl');
const docked = ref(false);

let scroller: HTMLElement | null = null;
let frame = 0;
function measure() {
	frame = 0;
	if (!stripEl.value || !scroller) return;
	const origin = scroller === document.documentElement ? 0 : scroller.getBoundingClientRect().top;
	docked.value = stickyTop.value > 0 && stripEl.value.getBoundingClientRect().top <= origin + stickyTop.value;
}
function schedule() {
	if (!frame) frame = requestAnimationFrame(measure);
}

onMounted(() => {
	if (!subTabs || !stripEl.value) return;
	scroller = getScrollContainer(stripEl.value) ?? document.documentElement;
	(scroller === document.documentElement ? window : scroller).addEventListener('scroll', schedule, { passive: true });
	window.addEventListener('resize', schedule, { passive: true });
	measure();
});

watchEffect(() => {
	if (!subTabs) return;
	subTabs.value = {
		tabs: tabs.value.map(item => ({ key: item.key, title: item.label })),
		tab: tab.value,
		docked: docked.value,
		select: key => { tab.value = key as typeof tab.value; },
	};
});

watchEffect(() => {
	void stickyTop.value;
	schedule();
});

onUnmounted(() => {
	if (frame) cancelAnimationFrame(frame);
	(scroller === document.documentElement ? window : scroller)?.removeEventListener('scroll', schedule);
	window.removeEventListener('resize', schedule);
	if (subTabs) subTabs.value = null;
});

const featuredPaginator = markRaw(new Paginator('users/featured-notes', {
	limit: 10,
	params: {
		userId: props.user.id,
	},
}));

const notesPaginator = markRaw(new Paginator('users/notes', {
	limit: 10,
	computedParams: computed(() => ({
		userId: props.user.id,
		withRenotes: tab.value === 'all',
		withReplies: tab.value === 'all',
		withChannelNotes: tab.value === 'all',
		withFiles: tab.value === 'files',
	})),
}));

defineExpose({
	reload: () => (tab.value === 'featured' ? featuredPaginator : notesPaginator).reload(),
});
</script>

<style lang="scss" module>
.tab {
	padding: calc(var(--MI-margin) / 2) 0;
	background: var(--MI_THEME-bg);
}

// The page header shows the live copy; keep this one's slot so the feed does not jump.
.docked {
	visibility: hidden;
}

.tl {
	background: var(--MI_THEME-bg);
	border-radius: var(--MI-radius);
	overflow: clip;
}
</style>
