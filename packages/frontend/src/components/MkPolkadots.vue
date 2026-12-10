<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { PolkadotsInputs } from '@/hybrid/polkadots.js';
import MunIsland from '@/components/MunIsland.vue';

const props = withDefaults(defineProps<{
	accented?: boolean;
	revered?: boolean;
	height?: number;
}>(), {
	accented: false,
	revered: false,
	height: 200,
});

const load = () => import('@/hybrid/polkadots.js').then(m => m.polkadots);
const report = (error: unknown) => console.error('Polkadots island failed', error);

const inputs = computed<PolkadotsInputs>(() => Object.freeze({ accented: props.accented, reversed: props.revered, height: props.height }));
</script>
