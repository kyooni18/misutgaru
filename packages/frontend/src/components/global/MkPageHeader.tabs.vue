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
import { attachTooltip } from '@/directives/tooltip.js';
import type { TabsInputs, TabsServices } from '@/hybrid/tabs.js';

const props = withDefaults(defineProps<{
	tabs?: readonly Tab[];
	tab?: string;
	label?: string;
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

const inputs = computed<TabsInputs>(() => Object.freeze({
	items: Object.freeze(props.tabs.map((item, index) => Object.freeze({
		id: item.key ? 'tab-' + item.key : 'action-' + index,
		index,
		title: item.title,
		icon: item.icon,
		selected: !!item.key && item.key === props.tab,
		action: !item.key,
		compact: props.compact || !!item.iconOnly,
	}))),
	label: props.label,
	centered: props.centered,
	upper: props.upper,
	segmented: props.segmented,
}));

const services = Object.freeze<TabsServices>({
	select(index, event) {
		const item = props.tabs[index];
		if (!item || (props.segmented && item.key === props.tab)) return;
		emit('tabClick', item.key);
		if (item.onClick) {
			event.preventDefault();
			event.stopPropagation();
			item.onClick(event);
		}
		if (item.key) emit('update:tab', item.key);
	},
	tooltip(title) {
		let dispose: (() => void) | undefined;
		return element => {
			dispose?.();
			dispose = element ? attachTooltip(element, title, { noDelay: true }) : undefined;
		};
	},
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
