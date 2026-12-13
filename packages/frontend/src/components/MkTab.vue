<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<TabStrip v-model:tab="model" :tabs="items" segmented/>
</template>

<script lang="ts">
export type Tab<T = string> = {
	key: T;
	icon?: string;
	label?: string;
};
</script>

<script setup lang="ts" generic="const T extends Tab">
import TabStrip from './global/MkPageHeader.tabs.vue';
import { computed } from 'vue';

const props = defineProps<{ tabs: T[] }>();
const model = defineModel<T['key']>();
const items = computed(() => props.tabs.map(item => ({ key: item.key, icon: item.icon, title: item.label ?? item.key })));
</script>
