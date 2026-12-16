<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts" setup>
import type { WordMuteInputs, WordMuteServices } from '@/hybrid/word-mute.js';
import MunIsland from '@/components/MunIsland.vue';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	muted: (string[] | string)[];
}>();

const emit = defineEmits<{
	(ev: 'save', value: (string[] | string)[]): void;
}>();

const load = () => import('@/hybrid/word-mute.js').then(m => m.wordMute);
const report = (error: unknown) => console.error('Word mute island failed', error);

const inputs: WordMuteInputs = Object.freeze({
	initial: props.muted.map(rule => Array.isArray(rule) ? rule.join(' ') : rule).join('\n'),
	heading: i18n.ts._wordMute.muteWords,
	description: i18n.ts._wordMute.muteWordsDescription,
	description2: i18n.ts._wordMute.muteWordsDescription2,
	save: i18n.ts.save,
});

const services: WordMuteServices = {
	save: words => emit('save', words),
	invalidPattern(line, message) {
		os.alert({
			type: 'error',
			title: i18n.ts.regexpError,
			text: i18n.tsx.regexpErrorDescription({ tab: 'word mute', line }) + '\n' + message,
		});
	},
};
</script>
