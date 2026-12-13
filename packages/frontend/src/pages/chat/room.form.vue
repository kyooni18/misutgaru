<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div
	:class="$style.root"
	@dragover.stop="onDragover"
	@drop.stop="onDrop"
>
	<label :for="textareaId" :class="$style.label" class="_acrylic">{{ i18n.ts._compose.chatMessage }}</label>
	<textarea
		:id="textareaId"
		ref="textareaEl"
		v-model="text"
		:class="$style.textarea"
		class="_acrylic"
		:placeholder="i18n.ts.inputMessageHere"
		:readonly="textareaReadOnly"
		:aria-describedby="sendError != null ? errorId : undefined"
		@keydown="onKeydown"
		@paste="onPaste"
	></textarea>
	<footer :class="$style.footer">
		<div v-if="sendError != null" :id="errorId" :class="$style.error" role="alert">
			<i class="ti ti-alert-triangle" aria-hidden="true"></i>
			<span :class="$style.errorText">{{ i18n.ts._compose.notSent }}: {{ sendError }} {{ i18n.ts._compose.inputKept }}</span>
			<button type="button" class="_textButton" :class="$style.errorRetry" :disabled="sending" @click="send">{{ i18n.ts.retry }}</button>
		</div>
		<div v-if="file" :class="$style.file">
			<i class="ti ti-paperclip" aria-hidden="true"></i>
			<span :class="$style.fileName">{{ file.name }}</span>
			<button type="button" class="_button" :class="$style.fileRemove" :aria-label="i18n.tsx._compose.removeAttachment({ name: file.name })" :title="i18n.tsx._compose.removeAttachment({ name: file.name })" @click="removeFile"><i class="ti ti-x" aria-hidden="true"></i></button>
		</div>
		<div :class="$style.buttons">
			<button type="button" class="_button" :class="$style.button" :aria-label="i18n.ts.attachFile" :title="i18n.ts.attachFile" @click="chooseFile"><i class="ti ti-photo-plus" aria-hidden="true"></i></button>
			<button type="button" class="_button" :class="$style.button" :aria-label="i18n.ts.chooseEmoji" :title="i18n.ts.chooseEmoji" @click="insertEmoji"><i class="ti ti-mood-happy" aria-hidden="true"></i></button>
			<button type="button" class="_button" :class="[$style.button, $style.send]" :disabled="!canSend || sending" :aria-label="i18n.ts.send" :aria-busy="sending" :title="i18n.ts.send" @click="send">
				<template v-if="!sending"><i class="ti ti-send" aria-hidden="true"></i></template><template v-if="sending"><MkLoading :em="true"/></template>
			</button>
		</div>
	</footer>
	<input ref="fileEl" style="display: none;" type="file" @change="onChangeFile"/>
</div>
</template>

<script lang="ts" setup>
import { onMounted, watch, ref, shallowRef, computed, nextTick, readonly, onBeforeUnmount } from 'vue';
import * as Misskey from 'misskey-js';
//import insertTextAtCursor from 'insert-text-at-cursor';
import { formatTimeString } from '@/utility/format-time-string.js';
import { selectFile } from '@/utility/drive.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { miLocalStorage } from '@/local-storage.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { prefer } from '@/preferences.js';
import { Autocomplete } from '@/utility/autocomplete.js';
import { emojiPicker } from '@/utility/emoji-picker.js';
import { checkDragDataType, getDragData } from '@/drag-and-drop.js';
import { genId } from '@/utility/id.js';

const props = defineProps<{
	user?: Misskey.entities.UserDetailed | null;
	room?: Misskey.entities.ChatRoom | null;
}>();

const textareaEl = shallowRef<HTMLTextAreaElement>();
const fileEl = shallowRef<HTMLInputElement>();

const text = ref<string>('');
const file = ref<Misskey.entities.DriveFile | null>(null);
const sending = ref(false);
const sendError = ref<string | null>(null);
const textareaId = `chat-form-${genId()}`;
const errorId = `${textareaId}-error`;
const textareaReadOnly = ref(false);
let autocompleteInstance: Autocomplete | null = null;

const canSend = computed(() => (text.value != null && text.value !== '') || file.value != null);

function getDraftKey() {
	return props.user ? 'user:' + props.user.id : 'room:' + props.room?.id;
}

let draftSaveTimer: number | null = null;

type ChatDrafts = Record<string, {
	updatedAt: string | Date;
	data: { text?: string; file?: Misskey.entities.DriveFile | null };
}>;

function readDrafts(): ChatDrafts {
	try {
		const raw = miLocalStorage.getItem('chatMessageDrafts');
		if (!raw) return {};

		const parsed = JSON.parse(raw) as unknown;
		return parsed != null && typeof parsed === 'object' && !Array.isArray(parsed)
			? parsed as ChatDrafts
			: {};
	} catch (error) {
		console.warn('[ChatForm] Ignoring invalid local draft storage', error);
		return {};
	}
}

function writeDrafts(drafts: ChatDrafts) {
	try {
		miLocalStorage.setItem('chatMessageDrafts', JSON.stringify(drafts));
	} catch (error) {
		console.warn('[ChatForm] Failed to save local draft', error);
	}
}

function scheduleDraftSave() {
	if (draftSaveTimer != null) window.clearTimeout(draftSaveTimer);
	draftSaveTimer = window.setTimeout(() => {
		draftSaveTimer = null;
		saveDraft();
	}, 400);
}

watch([text, file], scheduleDraftSave);

async function onPaste(ev: ClipboardEvent) {
	if (!ev.clipboardData) return;

	const pastedFileName = 'yyyy-MM-dd HH-mm-ss [{{number}}]';

	const clipboardData = ev.clipboardData;
	const items = clipboardData.items;

	if (items.length === 1) {
		if (items[0].kind === 'file') {
			const pastedFile = items[0].getAsFile();
			if (!pastedFile) return;
			const lio = pastedFile.name.lastIndexOf('.');
			const ext = lio >= 0 ? pastedFile.name.slice(lio) : '';
			const formattedName = formatTimeString(new Date(pastedFile.lastModified), pastedFileName).replace(/{{number}}/g, '1') + ext;
			const renamedFile = new File([pastedFile], formattedName, { type: pastedFile.type });
			os.launchUploader([renamedFile], { multiple: false }).then(driveFiles => {
				file.value = driveFiles[0];
			});
		}
	} else {
		if (items[0].kind === 'file') {
			os.alert({
				type: 'error',
				text: i18n.ts.onlyOneFileCanBeAttached,
			});
		}
	}
}

function onDragover(ev: DragEvent) {
	if (!ev.dataTransfer) return;

	const isFile = ev.dataTransfer.items[0].kind === 'file';
	if (isFile || checkDragDataType(ev, ['driveFiles'])) {
		ev.preventDefault();
		switch (ev.dataTransfer.effectAllowed) {
			case 'all':
			case 'uninitialized':
			case 'copy':
			case 'copyLink':
			case 'copyMove':
				ev.dataTransfer.dropEffect = 'copy';
				break;
			case 'linkMove':
			case 'move':
				ev.dataTransfer.dropEffect = 'move';
				break;
			default:
				ev.dataTransfer.dropEffect = 'none';
				break;
		}
	}
}

function onDrop(ev: DragEvent): void {
	if (!ev.dataTransfer) return;

	// ファイルだったら
	if (ev.dataTransfer.files.length === 1) {
		ev.preventDefault();
		os.launchUploader([Array.from(ev.dataTransfer.files)[0]], { multiple: false });
		return;
	} else if (ev.dataTransfer.files.length > 1) {
		ev.preventDefault();
		os.alert({
			type: 'error',
			text: i18n.ts.onlyOneFileCanBeAttached,
		});
		return;
	}

	//#region ドライブのファイル
	{
		const droppedData = getDragData(ev, 'driveFiles');
		if (droppedData != null) {
			file.value = droppedData[0];
			ev.preventDefault();
		}
	}
	//#endregion
}

function onKeydown(ev: KeyboardEvent) {
	if (ev.isComposing || ev.key === 'Process' || ev.keyCode === 229) return;
	if (ev.key === 'Enter') {
		if (prefer.s['chat.sendOnEnter']) {
			if (!(ev.ctrlKey || ev.metaKey || ev.shiftKey)) {
				send();
			}
		} else {
			if ((ev.ctrlKey || ev.metaKey)) {
				send();
			}
		}
	}
}

function chooseFile(ev: PointerEvent) {
	selectFile({
		anchorElement: ev.currentTarget ?? ev.target,
		multiple: false,
		label: i18n.ts.selectFile,
	}).then(selectedFile => {
		file.value = selectedFile;
	});
}

function onChangeFile() {
	if (fileEl.value == null || fileEl.value.files == null) return;

	if (fileEl.value.files[0]) {
		os.launchUploader(Array.from(fileEl.value.files), { multiple: false }).then(driveFiles => {
			file.value = driveFiles[0];
		});
	}
}

function removeFile() {
	file.value = null;
	textareaEl.value?.focus();
}

// A failed send keeps the text and file, says why next to the form, and
// offers Retry in place; the next edit or successful send clears the notice.
function send() {
	if (!canSend.value || sending.value) return;

	const request = props.user
		? misskeyApi('chat/messages/create-to-user', {
			toUserId: props.user.id,
			text: text.value ? text.value : undefined,
			fileId: file.value ? file.value.id : undefined,
		})
		: props.room
			? misskeyApi('chat/messages/create-to-room', {
				toRoomId: props.room.id,
				text: text.value ? text.value : undefined,
				fileId: file.value ? file.value.id : undefined,
			})
			: null;
	if (request == null) return;

	sending.value = true;
	request.then(() => {
		sendError.value = null;
		clear();
	}).catch(err => {
		console.error(err);
		sendError.value = typeof err?.message === 'string' && err.message !== '' ? err.message : i18n.ts.somethingHappened;
	}).then(() => {
		sending.value = false;
	});
}

watch(text, () => {
	if (!sending.value) sendError.value = null;
});

function clear() {
	text.value = '';
	file.value = null;
	deleteDraft();
}

function saveDraft() {
	const drafts = readDrafts();

	drafts[getDraftKey()] = {
		updatedAt: new Date().toISOString(),
		data: {
			text: text.value,
			file: file.value,
		},
	};

	writeDrafts(drafts);
}

function deleteDraft() {
	if (draftSaveTimer != null) {
		window.clearTimeout(draftSaveTimer);
		draftSaveTimer = null;
	}
	const drafts = readDrafts();

	delete drafts[getDraftKey()];

	writeDrafts(drafts);
}

async function insertEmoji(ev: MouseEvent) {
	textareaReadOnly.value = true;
	const target = ev.currentTarget ?? ev.target;
	if (target == null) return;

	// emojiPickerはダイアログが閉じずにtextareaとやりとりするので、
	// focustrapをかけているとinsertTextAtCursorが効かない
	// そのため、投稿フォームのテキストに直接注入する
	// See: https://github.com/misskey-dev/misskey/pull/14282
	//      https://github.com/misskey-dev/misskey/issues/14274

	let pos = textareaEl.value?.selectionStart ?? 0;
	let posEnd = textareaEl.value?.selectionEnd ?? text.value.length;
	emojiPicker.show(
		target as HTMLElement,
		emoji => {
			const textBefore = text.value.substring(0, pos);
			const textAfter = text.value.substring(posEnd);
			text.value = textBefore + emoji + textAfter;
			pos += emoji.length;
			posEnd += emoji.length;
		},
		() => {
			textareaReadOnly.value = false;
			nextTick(() => focus());
		},
	);
}

onMounted(() => {
	if (textareaEl.value != null) {
		autocompleteInstance = new Autocomplete(textareaEl.value, text);
	}

	// 書きかけの投稿を復元
	const draft = readDrafts()[getDraftKey()];
	if (draft) {
		text.value = draft.data.text ?? '';
		file.value = draft.data.file ?? null;
	}
});

onBeforeUnmount(() => {
	if (draftSaveTimer != null) {
		window.clearTimeout(draftSaveTimer);
		draftSaveTimer = null;
		saveDraft();
	}
	if (autocompleteInstance) {
		autocompleteInstance.detach();
		autocompleteInstance = null;
	}
});
</script>

<style lang="scss" module>
.root {
	position: relative;
	border-bottom: none;
	border-radius: 0;
	overflow: clip;
}

.textarea {
	cursor: auto;
	display: block;
	width: 100%;
	min-width: 100%;
	max-width: 100%;
	min-height: 80px;
	margin: 0;
	padding: 6px 16px 0 16px;
	resize: none;
	font-size: var(--body);
	font-family: inherit;
	outline: none;
	border: none;
	border-radius: 0;
	box-sizing: border-box;
	color: var(--MI_THEME-fg);
	field-sizing: content;
}

.footer {
	position: sticky;
	bottom: 0;
	background: var(--MI_THEME-panel);
}

.label {
	display: block;
	padding: 10px 16px 0 16px;
	font-size: var(--meta);
	color: var(--ink-2);
}

.error {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 4px 8px;
	padding: 8px 16px;
	font-size: var(--meta);
	color: var(--MI_THEME-error);
	border-bottom: solid 1px var(--MI_THEME-divider);
}

.errorText {
	flex: 1 1 12em;
	min-width: 0;
	overflow-wrap: anywhere;
}

.errorRetry {
	min-height: 44px;
	padding: 0 8px;
	font-weight: 700;
}

.file {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 0 0 0 16px;
}

.fileName {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.fileRemove {
	flex-shrink: 0;
	width: 44px;
	height: 44px;

	&:hover {
		color: var(--MI_THEME-error);
	}
}

.buttons {
	display: flex;
}

.button {
	height: 50px;
	aspect-ratio: 1;

	&:hover {
		color: var(--barley);
	}
}
.send {
	margin-left: auto;
	color: var(--barley);
}
.root { border-top: 1px solid var(--rule); }
.button { min-width: 44px; }
.button.send:enabled { background: var(--sun); color: var(--MI_THEME-fgOnAccent); border: 1px solid var(--ink); }
</style>
