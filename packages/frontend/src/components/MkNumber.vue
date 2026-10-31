<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland as="span" :load="loadNumber" :inputs="inputs" :services="services" @error="reportError"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import number from '@/filters/number.js';
import MunIsland from '@/components/MunIsland.vue';
import type { NumberInputs, NumberServices } from '@/hybrid/animated-number.js';

const props = defineProps<{
	value: number;
}>();

const inputs = computed<Readonly<NumberInputs>>(() => Object.freeze({ value: props.value }));
const services: NumberServices = Object.freeze({ format: number });
const loadNumber = () => import('@/hybrid/animated-number.js').then(module => module.animatedNumber);
const reportError = (error: unknown) => { console.error('Animated number island failed', error); };
</script>
