<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland as="span" :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { CodeInlineInputs } from '@/hybrid/code-inline.js';
import MunIsland from '@/components/MunIsland.vue';

const props = defineProps<{
	code: string;
}>();

const load = () => import('@/hybrid/code-inline.js').then(m => m.codeInline);
const report = (error: unknown) => console.error('Inline code island failed', error);

const inputs = computed<CodeInlineInputs>(() => Object.freeze({ code: props.code }));
</script>
