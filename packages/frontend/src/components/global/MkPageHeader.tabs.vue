<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :class="$style.host" :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts">
export type Tab = {
	key: string;
	onClick?: (ev: PointerEvent) => void;
	iconOnly?: boolean;
	title: string;
	icon?: string;
};
</script>

<script lang="ts" setup>
import { computed } from 'vue';
import MunIsland from '@/components/MunIsland.vue';
import { activateTab, tabOptions, tabTooltip } from '@/hybrid/tab-options.js';
import type { TabsServices } from '@/hybrid/tabs.js';

const props = withDefaults(defineProps<{
	tabs?: readonly Tab[];
	tab?: string;
	label?: string;
	blur?: boolean;
	centered?: boolean;
	upper?: boolean;
	segmented?: boolean;
	compact?: boolean;
}>(), {
	centered: true,
	tabs: () => [],
});

const emit = defineEmits<{
	(ev: 'update:tab', key: string): void;
	(ev: 'tabClick', key: string): void;
}>();

const inputs = computed(() => tabOptions(props));
const services = Object.freeze<TabsServices>({
	select(index, event) {
		const item = props.tabs[index];
		if (!item || (props.segmented && item.key === props.tab)) return;
		emit('tabClick', item.key);
		activateTab(item, event, key => emit('update:tab', key));
	},
	tooltip: tabTooltip,
});

const load = () => import('@/hybrid/tabs.js').then(m => m.tabs);
const report = (error: unknown) => console.error('Tab strip failed', error);
</script>

<style module lang="scss">
.host {
	min-width: 0;
	max-width: 100%;
	box-sizing: border-box;
}
</style>
