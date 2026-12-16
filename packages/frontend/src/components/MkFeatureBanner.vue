<!--
SPDX-FileCopyrightText: syuilo and other misskey contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland v-panel style="border-radius: var(--MI-radius);" :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { FeatureBannerInputs } from '@/hybrid/feature-banner.js';
import MunIsland from '@/components/MunIsland.vue';

const props = defineProps<{
	icon: string;
	color: string;
	text: string;
}>();

const load = () => import('@/hybrid/feature-banner.js').then(m => m.featureBanner);
const report = (error: unknown) => console.error('FeatureBanner island failed', error);
const inputs = computed<FeatureBannerInputs>(() => Object.freeze({
	icon: props.icon,
	color: props.color,
	text: props.text,
}));
</script>
