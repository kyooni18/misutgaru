<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div>
	<MunIsland :load="load" :inputs="inputs" @event="name => { if (name === 'retry') emit('retry'); }" @error="report"/>
	<slot></slot>
</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { feedback } from '@/hybrid/feedback.js';
import type { FeedbackInputs } from '@/hybrid/feedback.js';
import { instance } from '@/instance.js';

const props = defineProps<{
	type: 'empty' | 'notFound' | 'error';
	text?: string;
	retry?: boolean;
}>();
const emit = defineEmits<{ retry: [] }>();
const inputs = computed<FeedbackInputs>(() => Object.freeze({
	kind: props.type,
	text: props.text ?? (props.type === 'empty' ? i18n.ts.nothing : props.type === 'notFound' ? i18n.ts.notFound : i18n.ts.somethingHappened),
	image: props.type === 'empty' ? instance.infoImageUrl : props.type === 'notFound' ? instance.notFoundImageUrl : instance.serverErrorImageUrl,
	retry: props.retry ? i18n.ts.retry : undefined,
}));

// Recovery must work even when later chunk requests fail.
const load = async () => feedback;
const report = (error: unknown) => console.error('Feedback island failed', error);
</script>
