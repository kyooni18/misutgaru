<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div
	:class="[$style.root, { [$style.isSelected]: isSelected, [$style.isDisabled]: isDisabled }]"
	draggable="true"
	:title="title"
	@contextmenu.stop="onContextmenu"
	@dragstart="onDragstart"
	@dragend="onDragend"
>
	<div style="pointer-events: none;">
		<div v-if="$i?.avatarId == file.id" :class="[$style.label]">
			<img :class="$style.labelImg" src="/client-assets/label.svg"/>
			<p :class="$style.labelText">{{ i18n.ts.avatar }}</p>
		</div>
		<div v-if="$i?.bannerId == file.id" :class="[$style.label]">
			<img :class="$style.labelImg" src="/client-assets/label.svg"/>
			<p :class="$style.labelText">{{ i18n.ts.banner }}</p>
		</div>
		<div v-if="file.isSensitive" :class="[$style.label, $style.red]">
			<img :class="$style.labelImg" src="/client-assets/label-red.svg"/>
			<p :class="$style.labelText">{{ i18n.ts.sensitive }}</p>
		</div>

		<MkDriveFileThumbnail :class="$style.thumbnail" :file="file" fit="contain"/>

		<p :class="$style.name">
			<span>{{ file.name.lastIndexOf('.') != -1 ? file.name.substring(0, file.name.lastIndexOf('.')) : file.name }}</span>
			<span v-if="file.name.lastIndexOf('.') != -1" style="color: var(--ink-2);">{{ file.name.substring(file.name.lastIndexOf('.')) }}</span>
		</p>
	</div>
</div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import * as Misskey from 'misskey-js';
import MkDriveFileThumbnail from '@/components/MkDriveFileThumbnail.vue';
import bytes from '@/filters/bytes.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { getDriveFileMenu } from '@/utility/get-drive-file-menu.js';
import { setDragData } from '@/drag-and-drop.js';

const props = withDefaults(defineProps<{
	file: Misskey.entities.DriveFile;
	folder: Misskey.entities.DriveFolder | null;
	isSelected?: boolean;
	isDisabled?: boolean;
}>(), {
	isSelected: false,
	isDisabled: false,
});

const emit = defineEmits<{
	(ev: 'dragstart', dragEvent: DragEvent): void;
	(ev: 'dragend'): void;
}>();

const isDragging = ref(false);

const title = computed(() => `${props.file.name}\n${props.file.type} ${bytes(props.file.size)}`);

function onContextmenu(ev: PointerEvent) {
	os.contextMenu(getDriveFileMenu(props.file, props.folder), ev);
}

function onDragstart(ev: DragEvent) {
	if (props.isDisabled) return;

	if (ev.dataTransfer) {
		ev.dataTransfer.effectAllowed = 'move';
		setDragData(ev, 'driveFiles', [props.file]);
	}
	isDragging.value = true;

	emit('dragstart', ev);
}

function onDragend() {
	isDragging.value = false;
	emit('dragend');
}
</script>

<style lang="scss" module>
.root {
	padding: 8px;
	border-bottom: 1px solid var(--rule);
	cursor: pointer;

	> div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	&:hover, &.isSelected { background: var(--paper-2); }
	&.isSelected {
		outline: 1px solid var(--rule-strong);
		outline-offset: -1px;
		font-weight: 700;
	}
	&.isDisabled {
		cursor: not-allowed;
		color: var(--ink-2);
		.thumbnail { opacity: 0.5; }
	}
}

.label {
	order: 1;
	color: var(--ink-2);
	font-size: var(--meta);
	&.red { color: var(--brick); font-weight: 700; }
}

.labelImg { display: none; }
.labelText { margin: 0; }
.thumbnail { width: 48px; height: 48px; }
.name { flex: 1 1 8rem; margin: 0; overflow-wrap: anywhere; }
</style>
