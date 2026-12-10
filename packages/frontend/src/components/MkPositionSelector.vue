<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { PositionSelectorInputs, PositionSelectorServices, PositionX, PositionY } from '@/hybrid/position-selector.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';

const x = defineModel<string>('x', { default: 'center' });
const y = defineModel<string>('y', { default: 'center' });

const load = () => import('@/hybrid/position-selector.js').then(m => m.positionSelector);
const report = (error: unknown) => console.error('Position selector island failed', error);

const inputs = computed<PositionSelectorInputs>(() => Object.freeze({
	x: x.value,
	y: y.value,
	text: Object.freeze({ label: i18n.ts.position }),
}));

const services: PositionSelectorServices = Object.freeze({
	select(nx: PositionX, ny: PositionY) {
		x.value = nx;
		y.value = ny;
	},
});
</script>
