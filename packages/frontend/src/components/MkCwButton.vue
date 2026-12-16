<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" @event="toggle" @error="report"/>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { CwButtonInputs } from '@/hybrid/cw-button.js';
import MunIsland from '@/components/MunIsland.vue';
import type * as Misskey from 'misskey-js';
import type { PollEditorModelValue } from '@/components/MkPollEditor.types.js';
import { concat } from '@/utility/array.js';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	modelValue: boolean;
	text: string | null;
	renote?: Misskey.entities.Note | null;
	files?: Misskey.entities.DriveFile[];
	poll?: Misskey.entities.Note['poll'] | PollEditorModelValue | null;
}>();

const emit = defineEmits<{
	(ev: 'update:modelValue', v: boolean): void;
}>();

const label = computed(() => {
	return concat([
		props.text ? [i18n.tsx._cw.chars({ count: props.text.length })] : [],
		props.renote ? [i18n.ts.quote] : [],
		props.files && props.files.length !== 0 ? [i18n.tsx._cw.files({ count: props.files.length })] : [],
		props.poll != null ? [i18n.ts.poll] : [],
	] as string[][]).join(' / ');
});

function toggle() {
	emit('update:modelValue', !props.modelValue);
}

const load = () => import('@/hybrid/cw-button.js').then(m => m.cwButton);
const report = (error: unknown) => console.error('CwButton island failed', error);
const inputs = computed<CwButtonInputs>(() => Object.freeze({
	expanded: props.modelValue,
	action: props.modelValue ? i18n.ts._cw.hide : i18n.ts._cw.show,
	summary: label.value,
}));
</script>
