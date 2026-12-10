<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @error="report"/>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { DividerInputs } from '@/hybrid/divider.js';
import MunIsland from '@/components/MunIsland.vue';

const props = defineProps<{
	marginTopBottom?: string;
	marginLeftRight?: string;
	borderStyle?: string;
	borderWidth?: string;
	borderColor?: string;
}>();

const load = () => import('@/hybrid/divider.js').then(m => m.divider);
const report = (error: unknown) => console.error('Divider island failed', error);

const inputs = computed<DividerInputs>(() => {
	const style: Record<string, string> = {};
	if (props.marginTopBottom) { style.marginTop = props.marginTopBottom; style.marginBottom = props.marginTopBottom; }
	if (props.marginLeftRight) { style.marginLeft = props.marginLeftRight; style.marginRight = props.marginLeftRight; }
	if (props.borderStyle) style.borderTopStyle = props.borderStyle;
	if (props.borderWidth) style.borderTopWidth = props.borderWidth;
	if (props.borderColor) style.borderTopColor = props.borderColor;
	return Object.freeze({ style: Object.freeze(style) });
});
</script>
