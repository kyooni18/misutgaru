<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="win"
	:initialWidth="threadWindowDefaults.width"
	autoHeight
	:canResize="true"
	:closeButton="true"
	@closed="emit('closed')"
>
	<template #header>
		<i class="ti ti-message-2" style="margin-right: 0.5em;"></i>
		<span>{{ i18n.ts.note }}</span>
	</template>

	<div :class="$style.root">
		<MkNoteDetailed
			:note="note"
			:autoLoadThread="true"
			:showControls="true"
			:showReplyButton="false"
			:allowReply="false"
		/>
	</div>
</MkWindow>
</template>

<script lang="ts" setup>
import { threadWindowDefaults } from '@misutgaru/core';
import * as Misskey from 'misskey-js';
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import MkWindow from '@/components/MkWindow.vue';
import MkNoteDetailed from '@/components/MkNoteDetailed.vue';
import { i18n } from '@/i18n.js';
import { threadSheet } from '@/os.js';

const props = defineProps<{
	note: Misskey.entities.Note;
}>();

const emit = defineEmits<{
	(ev: 'closed'): void;
}>();

const win = useTemplateRef('win');
const close = () => { void win.value?.close(); };
onMounted(() => { Object.assign(threadSheet, { noteId: props.note.id, close }); });
onBeforeUnmount(() => {
	if (threadSheet.close === close) Object.assign(threadSheet, { noteId: null, close: null });
});
</script>

<style lang="scss" module>
.root {
	background: var(--MI_THEME-bg);
}
</style>
