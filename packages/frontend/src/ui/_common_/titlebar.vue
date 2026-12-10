<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import { host } from '@@/js/config.js';
import { computed, ref } from 'vue';
import type { TitlebarInputs, TitlebarServices } from '@/hybrid/titlebar.js';
import MunIsland from '@/components/MunIsland.vue';
import { instance } from '@/instance.js';
import { i18n } from '@/i18n.js';

const canBack = ref(true);

const load = () => import('@/hybrid/titlebar.js').then(m => m.titlebar);
const report = (error: unknown) => console.error('Titlebar island failed', error);

const inputs = computed<TitlebarInputs>(() => Object.freeze({
	iconUrl: instance.iconUrl || '/favicon.ico',
	name: instance.name ?? host,
	canBack: canBack.value,
	text: Object.freeze({ goBack: i18n.ts.goBack }),
}));

const services: TitlebarServices = Object.freeze({
	goBack() {
		window.history.back();
	},
});
</script>
