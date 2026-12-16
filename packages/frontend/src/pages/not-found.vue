<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { notFound } from '@/hybrid/not-found.js';
import type { NotFoundInputs } from '@/hybrid/not-found.js';
import MunIsland from '@/components/MunIsland.vue';
import { instance } from '@/instance.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { pleaseLogin } from '@/utility/please-login.js';

const props = defineProps<{
	showLoginPopup?: boolean;
}>();

if (props.showLoginPopup) {
	pleaseLogin({ path: '/' });
}

definePage(() => ({
	title: i18n.ts.notFound,
	icon: 'ti ti-alert-triangle',
}));

const load = async () => notFound;
const report = (error: unknown) => console.error('NotFound island failed', error);
const inputs = computed<NotFoundInputs>(() => Object.freeze({
	kind: 'notFound',
	text: i18n.ts.notFoundDescription,
	image: instance.notFoundImageUrl,
}));
</script>
