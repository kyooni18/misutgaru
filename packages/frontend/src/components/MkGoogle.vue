<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { GoogleInputs, GoogleServices } from '@/hybrid/google.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	q: string;
}>();

const load = () => import('@/hybrid/google.js').then(m => m.google);
const report = (error: unknown) => console.error('Search bar island failed', error);

const inputs = computed<GoogleInputs>(() => Object.freeze({
	q: props.q,
	text: Object.freeze({ search: i18n.ts.searchByGoogle }),
}));

const services: GoogleServices = Object.freeze({
	search(query: string) {
		const sp = new URLSearchParams();
		sp.append('q', query);
		window.open(`https://www.google.com/search?${sp.toString()}`, '_blank', 'noopener');
	},
});
</script>
