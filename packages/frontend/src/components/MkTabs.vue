<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<TabStrip v-model:tab="tab" :tabs="tabs" :centered="centered" :upper="tabHighlightUpper" :blur="blur" @tabClick="key => emit('tabClick', key)"/>
</template>

<script lang="ts">
export type Tab<K = string> = {
	key: K;
	onClick?: (ev: PointerEvent) => void;
	iconOnly?: boolean;
	title: string;
	icon?: string;
};
</script>

<script lang="ts" setup generic="const T extends Tab">
import TabStrip from './global/MkPageHeader.tabs.vue';

withDefaults(defineProps<{
	tabs?: T[];
	blur?: boolean;
	centered?: boolean;
	tabHighlightUpper?: boolean;
}>(), {
	tabs: () => ([] as T[]),
});

const emit = defineEmits<{
	(ev: 'tabClick', key: string): void;
}>();

const tab = defineModel<T['key']>('tab');
</script>
