<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland as="span" :class="[$style.host, { [$style.inline]: inline || em, [$style.mini]: mini }]" :load="load" :inputs="inputs" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import MunIsland from '@/components/MunIsland.vue';
import { i18n } from '@/i18n.js';
import { feedback } from '@/hybrid/feedback.js';
import type { FeedbackInputs } from '@/hybrid/feedback.js';
const props = withDefaults(defineProps<{
	static?: boolean;
	inline?: boolean;
	colored?: boolean;
	mini?: boolean;
	em?: boolean;
}>(), { colored: true });
const inputs = computed<FeedbackInputs>(() => Object.freeze({
	kind: 'loading',
	text: i18n.ts.loading,
	static: props.static,
	colored: props.colored,
	compact: props.em || props.inline || props.mini,
}));

// Recovery must work even when later chunk requests fail.
const load = async () => feedback;
const report = (error: unknown) => console.error('Feedback island failed', error);
</script>

<style lang="scss" module>
.host {
	display: block;
	text-align: center;
	cursor: wait;
	min-block-size: 1.25em;
	padding: 24px;

	&.mini { padding: 16px; }
	&.inline {
		display: inline-block;
		min-inline-size: 1em;
		vertical-align: middle;
		padding: 0;
	}
}
</style>
