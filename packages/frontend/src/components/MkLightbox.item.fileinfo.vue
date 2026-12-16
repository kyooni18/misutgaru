<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { LightboxFileInfoInputs } from '@/hybrid/lightbox-file-info.js';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import type { Content } from '@/components/MkLightbox.item.vue';

const props = defineProps<{
	content: Content;
}>();

const load = () => import('@/hybrid/lightbox-file-info.js').then(m => m.lightboxFileInfo);
const report = (error: unknown) => console.error('LightboxFileInfo island failed', error);
const inputs = computed<LightboxFileInfoInputs>(() => Object.freeze({
	filename: props.content.filename ?? null,
	description: props.content.file ? props.content.file.comment || '(' + i18n.ts.none + ')' : null,
	fileLabel: i18n.ts.fileName,
	descriptionLabel: i18n.ts.description,
}));
</script>
