<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div
	:class="[$style.root]"
	@dragover.stop="onDragover"
	@dragenter="onDragenter"
	@dragleave="onDragleave"
	@drop.stop="onDrop"
>
	<MunIsland :load="loadPostForm" :inputs="islandInputs" :services="islandServices" @event="onIslandEvent" @error="reportIslandError"/>
</div>
</template>

<script lang="ts" setup>
import { watch, nextTick, onMounted, defineAsyncComponent, provide, inject, shallowRef, ref, computed, toRaw, useTemplateRef, onUnmounted, onBeforeUnmount, useCssModule } from 'vue';
import * as mfm from 'mfm-js';
import * as Misskey from 'misskey-js';
import insertTextAtCursor from 'insert-text-at-cursor';
import { toASCII, toUnicode } from 'punycode.js';
import { host, url } from '@@/js/config.js';
import type { DirectiveBinding, ObjectDirective, ShallowRef } from 'vue';
import type { PostFormProps } from '@/types/post-form.js';
import type { MenuItem } from '@/types/menu.js';
import type { PollEditorModelValue } from '@/components/MkPollEditor.types.js';
import type { UploaderItem } from '@/composables/use-uploader.js';
import XTextCounter from '@/components/MkPostForm.TextCounter.vue';
import { erase, unique } from '@/utility/array.js';
import { extractMentions } from '@/utility/extract-mentions.js';
import { formatTimeString } from '@/utility/format-time-string.js';
import { Autocomplete } from '@/utility/autocomplete.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { chooseDriveFile } from '@/utility/drive.js';
import { store } from '@/store.js';
import { i18n } from '@/i18n.js';
import { instance } from '@/instance.js';
import { ensureSignin, notesCount, incNotesCount } from '@/i.js';
import { getAccounts, getAccountMenu } from '@/accounts.js';
import { deepClone } from '@/utility/clone.js';
import MkRippleEffect from '@/components/MkRippleEffect.vue';
import { miLocalStorage } from '@/local-storage.js';
import { claimAchievement } from '@/utility/achievements.js';
import { emojiPicker } from '@/utility/emoji-picker.js';
import { mfmFunctionPicker } from '@/utility/mfm-function-picker.js';
import { prefer } from '@/preferences.js';
import { getPluginHandlers } from '@/plugin.js';
import { DI } from '@/di.js';
import { globalEvents } from '@/events.js';
import { checkDragDataType, getDragData } from '@/drag-and-drop.js';
import { useUploader } from '@/composables/use-uploader.js';
import { startTour } from '@/utility/tour.js';
import { closeTip } from '@/tips.js';
import MunIsland from '@/components/MunIsland.vue';
import { attachTooltip } from '@/directives/tooltip.js';
import { clickAnimeDirective } from '@/directives/click-anime.js';
import type { PostFormEditorInputs, PostFormFooterInputs, PostFormFullServices, PostFormHeaderInputs, PostFormInputs, PostFormPollInputs, PostFormServices, PostFormTargetNote, PostFormTargetsInputs } from '@/hybrid/post-form.js';
import type { NoteActionServices } from '@/utility/note-native-services.js';
import type { MkABehavior } from '@/components/global/MkA.vue';
import { createNoteServices, noteSettings } from '@/utility/note-native-services.js';
import { createSnapshotChannel } from '@/hybrid/contracts.js';
import { useRouter } from '@/router.js';
import { showAttachMenu } from '@/utility/post-form-attach-menu.js';
import { getUploadName } from '@/composables/use-uploader.js';
import { hideAllTips } from '@/tips.js';
import { formatDateTimeString } from '@/utility/format-time-string.js';
import { addTime } from '@/utility/time.js';
import bytes from '@/filters/bytes.js';
import { isPreviewable, getType } from '@/utility/lightbox.js';
import type { Content } from '@/components/MkLightbox.types.js';
import { dateTimeFormat } from '@@/js/intl-const.js';
import { formatRelativeTime } from '@@/js/relative-time.js';
import { useLowresTime } from '@@/js/use-lowres-time.js';

const $i = ensureSignin();

const props = withDefaults(defineProps<PostFormProps & {
	fixed?: boolean;
	autofocus?: boolean;
	freezeAfterPosted?: boolean;
	mock?: boolean;
}>(), {
	initialVisibleUsers: () => [],
	autofocus: true,
	mock: false,
	initialLocalOnly: undefined,
});

provide(DI.mock, props.mock);

const emit = defineEmits<{
	(ev: 'posted'): void;
	(ev: 'cancel'): void;
	(ev: 'esc'): void;

	// Mock用
	(ev: 'fileChangeSensitive', fileId: string, to: boolean): void;
}>();

// The header and footer toolbars are native Mün islands; their anchor
// elements register here through the island services.
const islandElements = shallowRef<Record<string, HTMLElement | undefined>>({});
const textareaEl = computed(() => (islandElements.value.textarea as HTMLTextAreaElement | undefined) ?? null);
const cwInputEl = computed(() => (islandElements.value.cwInput as HTMLInputElement | undefined) ?? null);
const hashtagsInputEl = computed(() => (islandElements.value.hashtagsInput as HTMLInputElement | undefined) ?? null);
const visibilityButton = computed(() => islandElements.value.visibility ?? null);
const otherSettingsButton = computed(() => islandElements.value.other ?? null);
const accountMenuEl = computed(() => islandElements.value.account ?? null);
const submitButtonEl = computed(() => islandElements.value.submit ?? null);
const footerEl = computed(() => islandElements.value.footer ?? null);

const preparing = ref(false);
const posting = ref(false);
const posted = ref(false);
const text = ref(props.initialText ?? '');
const files = ref(props.initialFiles ?? []);
const poll = ref<PollEditorModelValue | null>(null);
const useCw = ref<boolean>(!!props.initialCw);
const showPreview = ref(store.s.showPreview);
watch(showPreview, () => store.set('showPreview', showPreview.value));
const showAddMfmFunction = ref(prefer.s.enableQuickAddMfmFunction);
watch(showAddMfmFunction, () => prefer.commit('enableQuickAddMfmFunction', showAddMfmFunction.value));
const cw = ref<string | null>(props.initialCw ?? null);
const localOnly = ref(props.initialLocalOnly ?? (prefer.s.rememberNoteVisibility ? store.s.localOnly : prefer.s.defaultNoteLocalOnly));
const visibility = ref(props.initialVisibility ?? (prefer.s.rememberNoteVisibility ? store.s.visibility : prefer.s.defaultNoteVisibility));
const visibleUsers = ref<Misskey.entities.UserLite[]>([]);
if (props.initialVisibleUsers) {
	props.initialVisibleUsers.forEach(u => pushVisibleUser(u));
}
const reactionAcceptance = ref(store.s.reactionAcceptance);
const scheduledAt = ref<number | null>(null);
const draghover = ref(false);
const quoteId = ref<string | null>(null);
const hasNotSpecifiedMentions = ref(false);

function readRecentHashtags(): string[] {
	try {
		const raw = miLocalStorage.getItem('hashtags');
		if (!raw) return [];
		const parsed = JSON.parse(raw) as unknown;
		return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
	} catch (error) {
		console.warn('[MkPostForm] Ignoring invalid hashtag history', error);
		return [];
	}
}

const recentHashtags = ref(readRecentHashtags());
const imeText = ref('');
const showingOptions = ref(false);
const textAreaReadOnly = ref(false);
const justEndedComposition = ref(false);
const renoteTargetNote: ShallowRef<PostFormProps['renote'] | null> = shallowRef(props.renote);
const replyTargetNote: ShallowRef<PostFormProps['reply'] | null> = shallowRef(props.reply);
const targetChannel = shallowRef(props.channel);

const serverDraftId = ref<string | null>(null);
const postFormActions = getPluginHandlers('post_form_action');

let textAutocomplete: Autocomplete | null = null;
let cwAutocomplete: Autocomplete | null = null;
let hashtagAutocomplete: Autocomplete | null = null;

const uploader = useUploader({
	multiple: true,
});

onUnmounted(() => {
	uploader.dispose();
});

uploader.events.on('itemUploaded', ctx => {
	files.value.push(ctx.item.uploaded!);
	uploader.removeItem(ctx.item);
});

const draftKey = computed((): string => {
	let key = targetChannel.value ? `channel:${targetChannel.value.id}` : '';

	if (renoteTargetNote.value) {
		key += `renote:${renoteTargetNote.value.id}`;
	} else if (replyTargetNote.value) {
		key += `reply:${replyTargetNote.value.id}`;
	} else {
		key += `note:${$i.id}`;
	}

	return key;
});

const placeholder = computed((): string => {
	if (renoteTargetNote.value) {
		return i18n.ts._postForm.quotePlaceholder;
	} else if (replyTargetNote.value) {
		return i18n.ts._postForm.replyPlaceholder;
	} else if (targetChannel.value) {
		return i18n.ts._postForm.channelPlaceholder;
	} else {
		const xs = [
			i18n.ts._postForm._placeholders.a,
			i18n.ts._postForm._placeholders.b,
			i18n.ts._postForm._placeholders.c,
			i18n.ts._postForm._placeholders.d,
			i18n.ts._postForm._placeholders.e,
			i18n.ts._postForm._placeholders.f,
		];
		return xs[Math.floor(Math.random() * xs.length)];
	}
});

const submitText = computed((): string => {
	return scheduledAt.value != null
		? i18n.ts.schedule
		: renoteTargetNote.value
			? i18n.ts.quote
			: replyTargetNote.value
				? i18n.ts.reply
				: i18n.ts.note;
});

const submitIcon = computed((): string => {
	return posted.value ? 'ti ti-check' : scheduledAt.value != null ? 'ti ti-calendar-time' : replyTargetNote.value ? 'ti ti-arrow-back-up' : renoteTargetNote.value ? 'ti ti-quote' : 'ti ti-send';
});

const textLength = computed((): number => {
	return (text.value + imeText.value).length;
});

const maxTextLength = computed((): number => {
	return instance ? instance.maxNoteTextLength : 1000;
});

const cwTextLength = computed((): number => {
	return cw.value?.length ?? 0;
});

const maxCwTextLength = 100;

const canPost = computed((): boolean => {
	return !props.mock && !preparing.value && !posting.value && !posted.value && !uploader.uploading.value && (uploader.items.value.length === 0 || uploader.readyForUpload.value) &&
		(
			1 <= textLength.value ||
			1 <= files.value.length ||
			1 <= uploader.items.value.length ||
			poll.value != null ||
			renoteTargetNote.value != null ||
			quoteId.value != null
		) &&
		(textLength.value <= maxTextLength.value) &&
		(
			useCw.value ?
				(
					cw.value != null && cw.value.trim() !== '' &&
					cwTextLength.value <= maxCwTextLength
				) : true
		) &&
		(files.value.length <= 16) &&
		(!poll.value || poll.value.choices.length >= 2);
});

// cannot save pure renote as draft
const canSaveAsServerDraft = computed((): boolean => {
	return canPost.value && (textLength.value > 0 || files.value.length > 0 || poll.value != null);
});

const withHashtags = store.model('postFormWithHashtags');
const hashtags = store.model('postFormHashtags');

let missingMentionCheckTimer: number | null = null;

function scheduleMissingMentionCheck() {
	if (missingMentionCheckTimer != null) window.clearTimeout(missingMentionCheckTimer);
	missingMentionCheckTimer = window.setTimeout(() => {
		missingMentionCheckTimer = null;
		checkMissingMention();
	}, 120);
}

watch([text, visibility], scheduleMissingMentionCheck, { immediate: true });
watch(visibleUsers, scheduleMissingMentionCheck, { deep: true });

if (props.mention) {
	text.value = props.mention.host ? `@${props.mention.username}@${toASCII(props.mention.host)}` : `@${props.mention.username}`;
	text.value += ' ';
}

if (replyTargetNote.value && (replyTargetNote.value.user.username !== $i.username || (replyTargetNote.value.user.host != null && replyTargetNote.value.user.host !== host))) {
	text.value = `@${replyTargetNote.value.user.username}${replyTargetNote.value.user.host != null ? '@' + toASCII(replyTargetNote.value.user.host) : ''} `;
}

if (replyTargetNote.value && replyTargetNote.value.text != null) {
	const ast = mfm.parse(replyTargetNote.value.text);
	const otherHost = replyTargetNote.value.user.host;

	for (const x of extractMentions(ast)) {
		const mention = x.host ?
			`@${x.username}@${toASCII(x.host)}` :
			(otherHost == null || otherHost === host) ?
				`@${x.username}` :
				`@${x.username}@${toASCII(otherHost)}`;

		// 自分は除外
		if ($i.username === x.username && (x.host == null || x.host === host)) continue;

		// 重複は除外
		if (text.value.includes(`${mention} `)) continue;

		text.value += `${mention} `;
	}
}

if ($i.isSilenced && visibility.value === 'public') {
	visibility.value = 'home';
}

if (targetChannel.value) {
	visibility.value = 'public';
	localOnly.value = true; // TODO: チャンネルが連合するようになった折には消す
}

// 公開以外へのリプライ時は元の公開範囲を引き継ぐ
if (replyTargetNote.value && ['home', 'followers', 'specified'].includes(replyTargetNote.value.visibility)) {
	if (replyTargetNote.value.visibility === 'home' && visibility.value === 'followers') {
		visibility.value = 'followers';
	} else if (['home', 'followers'].includes(replyTargetNote.value.visibility) && visibility.value === 'specified') {
		visibility.value = 'specified';
	} else {
		visibility.value = replyTargetNote.value.visibility;
	}

	if (visibility.value === 'specified') {
		if (replyTargetNote.value.visibleUserIds) {
			misskeyApi('users/show', {
				userIds: replyTargetNote.value.visibleUserIds.filter(uid => uid !== $i.id && uid !== replyTargetNote.value?.userId),
			}).then(users => {
				users.forEach(u => pushVisibleUser(u));
			});
		}

		if (replyTargetNote.value.userId !== $i.id) {
			pushVisibleUser(replyTargetNote.value.user);
		}
	}
}

if (props.specified) {
	visibility.value = 'specified';
	pushVisibleUser(props.specified);
}

// keep cw when reply
if (prefer.s.keepCw && replyTargetNote.value && replyTargetNote.value.cw) {
	useCw.value = true;
	cw.value = replyTargetNote.value.cw;
}

function watchForDraft() {
	watch([
		text,
		useCw,
		cw,
		visibility,
		localOnly,
		quoteId,
		reactionAcceptance,
		scheduledAt,
	], scheduleDraftSave);
	watch([poll, files, visibleUsers], scheduleDraftSave, { deep: true });
}

function checkMissingMention() {
	if (visibility.value === 'specified') {
		const ast = mfm.parse(text.value);

		for (const x of extractMentions(ast)) {
			if (!visibleUsers.value.some(u => (u.username === x.username) && ((u.host === x.host) || (x.host === host && u.host == null)))) {
				hasNotSpecifiedMentions.value = true;
				return;
			}
		}
	}
	hasNotSpecifiedMentions.value = false;
}

function addMissingMention() {
	const ast = mfm.parse(text.value);

	for (const x of extractMentions(ast)) {
		if (!visibleUsers.value.some(u => (u.username === x.username) && (u.host === x.host))) {
			misskeyApi('users/show', { username: x.username, host: x.host }).then(user => {
				pushVisibleUser(user);
			});
		}
	}
}

function togglePoll() {
	if (poll.value) {
		poll.value = null;
	} else {
		poll.value = {
			choices: ['', ''],
			multiple: false,
			expiresAt: null,
			expiredAfter: null,
		};
	}
}

function addTag(tag: string) {
	if (textareaEl.value == null) return;
	insertTextAtCursor(textareaEl.value, ` #${tag} `);
}

function focus() {
	if (textareaEl.value) {
		textareaEl.value.focus();
		textareaEl.value.setSelectionRange(textareaEl.value.value.length, textareaEl.value.value.length);
	}
}

function chooseFileFromPc(ev: PointerEvent) {
	if (props.mock) return;

	os.chooseFileFromPc({ multiple: true }).then(files => {
		if (files.length === 0) return;
		uploader.addFiles(files);
	});
}

function chooseFileFromDrive(ev: PointerEvent) {
	if (props.mock) return;

	chooseDriveFile({ multiple: true }).then(driveFiles => {
		files.value.push(...driveFiles);
	});
}

function detachFile(id: Misskey.entities.DriveFile['id']) {
	files.value = files.value.filter(x => x.id !== id);
}

function updateFileSensitive(file: Misskey.entities.DriveFile, isSensitive: boolean) {
	if (props.mock) {
		emit('fileChangeSensitive', file.id, isSensitive);
	}
	files.value[files.value.findIndex(x => x.id === file.id)].isSensitive = isSensitive;
}

function updateFileName(file: Misskey.entities.DriveFile, name: Misskey.entities.DriveFile['name']) {
	files.value[files.value.findIndex(x => x.id === file.id)].name = name;
}

function setVisibility() {
	if (targetChannel.value) {
		visibility.value = 'public';
		localOnly.value = true; // TODO: チャンネルが連合するようになった折には消す
		return;
	}

	const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkVisibilityPicker.vue')), {
		currentVisibility: visibility.value,
		isSilenced: $i.isSilenced,
		anchorElement: visibilityButton.value,
		...(replyTargetNote.value ? { isReplyVisibilitySpecified: replyTargetNote.value.visibility === 'specified' } : {}),
	}, {
		changeVisibility: v => {
			visibility.value = v;
			if (prefer.s.rememberNoteVisibility) {
				store.set('visibility', visibility.value);
			}
		},
		closed: () => dispose(),
	});
}

async function toggleLocalOnly() {
	if (targetChannel.value) {
		visibility.value = 'public';
		localOnly.value = true; // TODO: チャンネルが連合するようになった折には消す
		return;
	}

	const neverShowInfo = miLocalStorage.getItem('neverShowLocalOnlyInfo');

	if (!localOnly.value && neverShowInfo !== 'true') {
		const confirm = await os.actions({
			type: 'question',
			title: i18n.ts.disableFederationConfirm,
			text: i18n.ts.disableFederationConfirmWarn,
			actions: [
				{
					value: 'yes' as const,
					text: i18n.ts.disableFederationOk,
					primary: true,
				},
				{
					value: 'neverShow' as const,
					text: `${i18n.ts.disableFederationOk} (${i18n.ts.neverShow})`,
					danger: true,
				},
				{
					value: 'no' as const,
					text: i18n.ts.cancel,
				},
			],
		});
		if (confirm.canceled) return;
		if (confirm.result === 'no') return;

		if (confirm.result === 'neverShow') {
			miLocalStorage.setItem('neverShowLocalOnlyInfo', 'true');
		}
	}

	localOnly.value = !localOnly.value;
	if (prefer.s.rememberNoteVisibility) {
		store.set('localOnly', localOnly.value);
	}
}

async function toggleReactionAcceptance() {
	const select = await os.select({
		title: i18n.ts.reactionAcceptance,
		items: [
			{ value: null, label: i18n.ts.all },
			{ value: 'likeOnlyForRemote' as const, label: i18n.ts.likeOnlyForRemote },
			{ value: 'nonSensitiveOnly' as const, label: i18n.ts.nonSensitiveOnly },
			{ value: 'nonSensitiveOnlyForLocalLikeOnlyForRemote' as const, label: i18n.ts.nonSensitiveOnlyForLocalLikeOnlyForRemote },
			{ value: 'likeOnly' as const, label: i18n.ts.likeOnly },
		],
		default: reactionAcceptance.value,
	});
	if (select.canceled) return;
	reactionAcceptance.value = select.result;
}

//#region その他の設定メニューpopup
function showOtherSettings() {
	let reactionAcceptanceIcon = 'ti ti-icons';
	let reactionAcceptanceCaption = '';

	switch (reactionAcceptance.value) {
		case 'likeOnly':
			reactionAcceptanceIcon = 'ti ti-heart _love';
			reactionAcceptanceCaption = i18n.ts.likeOnly;
			break;

		case 'likeOnlyForRemote':
			reactionAcceptanceIcon = 'ti ti-heart-plus';
			reactionAcceptanceCaption = i18n.ts.likeOnlyForRemote;
			break;

		case 'nonSensitiveOnly':
			reactionAcceptanceCaption = i18n.ts.nonSensitiveOnly;
			break;

		case 'nonSensitiveOnlyForLocalLikeOnlyForRemote':
			reactionAcceptanceCaption = i18n.ts.nonSensitiveOnlyForLocalLikeOnlyForRemote;
			break;

		default:
			reactionAcceptanceCaption = i18n.ts.all;
			break;
	}

	const menuItems = [{
		type: 'component',
		component: XTextCounter,
		props: {
			textLength: textLength,
		},
	}, { type: 'divider' }, {
		icon: reactionAcceptanceIcon,
		text: i18n.ts.reactionAcceptance,
		caption: reactionAcceptanceCaption,
		action: () => {
			toggleReactionAcceptance();
		},
	}, { type: 'divider' }, {
		type: 'button',
		text: i18n.ts._drafts.saveToDraft,
		icon: 'ti ti-cloud-upload',
		action: async () => {
			if (!canSaveAsServerDraft.value) {
				return os.alert({
					type: 'error',
					text: i18n.ts._drafts.cannotCreateDraft,
				});
			}
			saveServerDraft();
		},
	}, ...($i.policies.scheduledNoteLimit > 0 ? [{
		icon: 'ti ti-calendar-time',
		text: i18n.ts.schedulePost + '...',
		action: () => {
			schedule();
		},
	}] : []), { type: 'divider' }, {
		type: 'switch',
		icon: 'ti ti-eye',
		text: i18n.ts.preview,
		ref: showPreview,
	}, {
		icon: 'ti ti-trash',
		text: i18n.ts.reset,
		danger: true,
		action: async () => {
			if (props.mock) return;
			const { canceled } = await os.confirm({
				type: 'question',
				text: i18n.ts.resetAreYouSure,
			});
			if (canceled) return;
			clear();
		},
	}] satisfies MenuItem[];

	os.popupMenu(menuItems, otherSettingsButton.value);
}
//#endregion

function pushVisibleUser(user: Misskey.entities.UserLite) {
	if (!visibleUsers.value.some(u => u.username === user.username && u.host === user.host)) {
		visibleUsers.value.push(user);
	}
}

function addVisibleUser() {
	os.selectUser().then(user => {
		pushVisibleUser(user);

		if (!text.value.toLowerCase().includes(`@${user.username.toLowerCase()}`)) {
			text.value = `@${Misskey.acct.toString(user)} ${text.value}`;
		}
	});
}

function removeVisibleUser(id: string) {
	visibleUsers.value = visibleUsers.value.filter(u => u.id !== id);
}

function clear() {
	text.value = '';
	cw.value = null;
	files.value = [];
	poll.value = null;
	quoteId.value = null;
	scheduledAt.value = null;
	uploader.reset();
}

function onKeydown(ev: KeyboardEvent) {
	// Safari may deliver compositionend just before the committing keydown.
	if (ev.isComposing || justEndedComposition.value || ev.keyCode === 229) return;
	if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
		ev.preventDefault();
		if (!ev.repeat) void post();
	}
	if (ev.key === 'Escape') emit('esc');
}

function onKeyup(ev: KeyboardEvent) {
	justEndedComposition.value = false;
}

function onCompositionUpdate(ev: CompositionEvent) {
	imeText.value = ev.data;
}

function onCompositionEnd(ev: CompositionEvent) {
	imeText.value = '';
	justEndedComposition.value = true;
}

const pastedFileName = 'yyyy-MM-dd HH-mm-ss [{{number}}]';

async function onPaste(ev: ClipboardEvent) {
	if (props.mock) return;
	if (ev.clipboardData == null) return;
	if (textareaEl.value == null) return;

	let pastedFiles: File[] = [];
	for (const { item, i } of Array.from(ev.clipboardData.items, (data, x) => ({ item: data, i: x }))) {
		if (item.kind === 'file') {
			const file = item.getAsFile();
			if (!file) continue;
			const lio = file.name.lastIndexOf('.');
			const ext = lio >= 0 ? file.name.slice(lio) : '';
			const formattedName = `${formatTimeString(new Date(file.lastModified), pastedFileName).replace(/{{number}}/g, `${i + 1}`)}${ext}`;
			const renamedFile = new File([file], formattedName, { type: file.type });
			pastedFiles.push(renamedFile);
		}
	}
	if (pastedFiles.length > 0) {
		ev.preventDefault();
		uploader.addFiles(pastedFiles);
		return;
	}

	const paste = ev.clipboardData.getData('text');

	if (!renoteTargetNote.value && !quoteId.value && paste.startsWith(url + '/notes/')) {
		ev.preventDefault();

		const { canceled } = await os.confirm({
			type: 'info',
			text: i18n.ts.quoteQuestion,
		});

		if (canceled) {
			insertTextAtCursor(textareaEl.value, paste);
			return;
		}

		quoteId.value = paste.substring(url.length).match(/^\/notes\/(.+?)\/?$/)?.[1] ?? null;
	}

	if (paste.length > 1000) {
		ev.preventDefault();

		const { canceled } = await os.confirm({
			type: 'info',
			text: i18n.ts.attachAsFileQuestion,
		});

		if (canceled) {
			insertTextAtCursor(textareaEl.value, paste);
			return;
		}

		const fileName = formatTimeString(new Date(), pastedFileName).replace(/{{number}}/g, '0');
		const file = new File([paste], `${fileName}.txt`, { type: 'text/plain' });
		uploader.addFiles([file]);
	}
}

function onDragover(ev: DragEvent) {
	if (ev.dataTransfer == null) return;
	if (ev.dataTransfer.items[0] == null) return;

	const isFile = ev.dataTransfer.items[0].kind === 'file';
	if (isFile || checkDragDataType(ev, ['driveFiles'])) {
		ev.preventDefault();
		draghover.value = true;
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

function onDragenter() {
	draghover.value = true;
}

function onDragleave() {
	draghover.value = false;
}

function onDrop(ev: DragEvent): void {
	draghover.value = false;

	// ファイルだったら
	if (ev.dataTransfer && ev.dataTransfer.files.length > 0) {
		ev.preventDefault();
		uploader.addFiles(Array.from(ev.dataTransfer.files));
		return;
	}

	//#region ドライブのファイル
	{
		const droppedData = getDragData(ev, 'driveFiles');
		if (droppedData != null) {
			files.value.push(...droppedData);
			ev.preventDefault();
		}
	}
	//#endregion
}

type StoredDraft = {
	updatedAt: string;
	data: {
		text: string;
		useCw: boolean;
		cw: string | null;
		visibility: 'public' | 'home' | 'followers' | 'specified';
		localOnly: boolean;
		files: Misskey.entities.DriveFile[];
		poll: PollEditorModelValue | null;
		visibleUserIds?: string[];
		quoteId: string | null;
		reactionAcceptance: 'likeOnly' | 'likeOnlyForRemote' | 'nonSensitiveOnly' | 'nonSensitiveOnlyForLocalLikeOnlyForRemote' | null;
		scheduledAt: number | null;
	};
};

type StoredDrafts = Record<string, StoredDraft>;

let draftSaveTimer: number | null = null;

function readStoredDrafts(): StoredDrafts {
	try {
		const raw = miLocalStorage.getItem('drafts');
		if (!raw) return {};
		const parsed = JSON.parse(raw) as unknown;
		if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

		const drafts: StoredDrafts = {};
		const isRecord = (value: unknown): value is Record<string, unknown> => value != null && typeof value === 'object' && !Array.isArray(value);
		const isNullableString = (value: unknown): value is string | null => value === null || typeof value === 'string';
		const isNullableNumber = (value: unknown): value is number | null => value === null || typeof value === 'number';
		const isStoredDriveFile = (value: unknown): value is Misskey.entities.DriveFile => isRecord(value)
			&& typeof value.id === 'string'
			&& typeof value.name === 'string'
			&& typeof value.type === 'string'
			&& typeof value.url === 'string'
			&& isNullableString(value.thumbnailUrl)
			&& typeof value.isSensitive === 'boolean'
			&& isNullableString(value.comment)
			&& isRecord(value.properties)
			&& (value.properties.width === undefined || typeof value.properties.width === 'number')
			&& (value.properties.height === undefined || typeof value.properties.height === 'number');
		const visibilityValues = ['public', 'home', 'followers', 'specified'] as const;
		const reactionAcceptanceValues = ['likeOnly', 'likeOnlyForRemote', 'nonSensitiveOnly', 'nonSensitiveOnlyForLocalLikeOnlyForRemote'] as const;

		for (const [key, candidate] of Object.entries(parsed)) {
			if (!isRecord(candidate) || !isRecord(candidate.data)) continue;
			const data = candidate.data;
			if (typeof data.text !== 'string') continue;
			const text = data.text;
			const poll = isRecord(data.poll)
				&& Array.isArray(data.poll.choices)
				&& data.poll.choices.every((choice): choice is string => typeof choice === 'string')
				&& typeof data.poll.multiple === 'boolean'
				&& isNullableNumber(data.poll.expiresAt)
				&& isNullableNumber(data.poll.expiredAfter)
				? data.poll as PollEditorModelValue
				: null;
			const visibility = visibilityValues.includes(data.visibility as typeof visibilityValues[number])
				? data.visibility as StoredDraft['data']['visibility']
				: 'public';
			const reactionAcceptance = reactionAcceptanceValues.includes(data.reactionAcceptance as typeof reactionAcceptanceValues[number])
				? data.reactionAcceptance as NonNullable<StoredDraft['data']['reactionAcceptance']>
				: null;

			drafts[key] = {
				updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : '',
				data: {
					text,
					useCw: typeof data.useCw === 'boolean' ? data.useCw : false,
					cw: isNullableString(data.cw) ? data.cw : null,
					visibility,
					localOnly: typeof data.localOnly === 'boolean' ? data.localOnly : false,
					files: Array.isArray(data.files)
						? data.files.filter(isStoredDriveFile)
						: [],
					poll,
					...(Array.isArray(data.visibleUserIds) ? { visibleUserIds: data.visibleUserIds.filter((id): id is string => typeof id === 'string') } : {}),
					quoteId: isNullableString(data.quoteId) ? data.quoteId : null,
					reactionAcceptance,
					scheduledAt: isNullableNumber(data.scheduledAt) ? data.scheduledAt : null,
				},
			};
		}

		return drafts;
	} catch (error) {
		console.warn('[MkPostForm] Ignoring invalid local draft storage', error);
		return {};
	}
}

function writeStoredDrafts(draftsData: StoredDrafts) {
	try {
		miLocalStorage.setItem('drafts', JSON.stringify(draftsData));
	} catch (error) {
		console.warn('[MkPostForm] Failed to save local draft', error);
	}
}

function scheduleDraftSave() {
	if (props.instant || props.mock) return;
	if (draftSaveTimer != null) window.clearTimeout(draftSaveTimer);
	draftSaveTimer = window.setTimeout(() => {
		draftSaveTimer = null;
		saveDraft();
	}, 400);
}

function saveDraft() {
	if (props.instant || props.mock) return;

	const draftsData = readStoredDrafts();

	draftsData[draftKey.value] = {
		updatedAt: new Date().toISOString(),
		data: {
			text: text.value,
			useCw: useCw.value,
			cw: cw.value,
			visibility: visibility.value,
			localOnly: localOnly.value,
			files: files.value,
			poll: poll.value,
			...( visibleUsers.value.length > 0 ? { visibleUserIds: visibleUsers.value.map(x => x.id) } : {}),
			quoteId: quoteId.value,
			reactionAcceptance: reactionAcceptance.value,
			scheduledAt: scheduledAt.value,
		},
	};

	writeStoredDrafts(draftsData);
}

function deleteDraft() {
	if (draftSaveTimer != null) {
		window.clearTimeout(draftSaveTimer);
		draftSaveTimer = null;
	}
	const draftsData = readStoredDrafts();

	delete draftsData[draftKey.value];

	writeStoredDrafts(draftsData);
}

async function saveServerDraft(options: {
	isActuallyScheduled?: boolean;
} = {}) {
	return await os.apiWithDialog(serverDraftId.value == null ? 'notes/drafts/create' : 'notes/drafts/update', {
		...(serverDraftId.value == null ? {} : { draftId: serverDraftId.value }),
		text: text.value,
		cw: useCw.value ? cw.value || null : null,
		visibility: visibility.value,
		localOnly: localOnly.value,
		hashtag: hashtags.value,
		fileIds: files.value.map(f => f.id),
		poll: poll.value,
		visibleUserIds: visibleUsers.value.map(x => x.id),
		renoteId: renoteTargetNote.value ? renoteTargetNote.value.id : quoteId.value ? quoteId.value : null,
		replyId: replyTargetNote.value ? replyTargetNote.value.id : null,
		channelId: targetChannel.value ? targetChannel.value.id : null,
		reactionAcceptance: reactionAcceptance.value,
		scheduledAt: scheduledAt.value,
		isActuallyScheduled: options.isActuallyScheduled ?? false,
	});
}

function isAnnoying(text: string): boolean {
	return text.includes('$[x2') ||
		text.includes('$[x3') ||
		text.includes('$[x4') ||
		text.includes('$[scale') ||
		text.includes('$[position');
}

async function uploadFiles() {
	await uploader.upload();

	for (const uploadedItem of uploader.items.value.filter(x => x.uploaded != null)) {
		files.value.push(uploadedItem.uploaded!);
		uploader.removeItem(uploadedItem);
	}
}

async function post(ev?: PointerEvent) {
	// Lock synchronously, including upload, confirmation and plugin work.
	if (!canPost.value) return;
	preparing.value = true;
	try {
		await submitNote(ev);
	} finally {
		preparing.value = false;
	}
}

async function submitNote(ev?: PointerEvent) {
	if (ev != null) {
		const el = (ev.currentTarget ?? ev.target) as HTMLElement | null;

		if (el && prefer.s.animation) {
			const rect = el.getBoundingClientRect();
			const x = rect.left + (el.offsetWidth / 2);
			const y = rect.top + (el.offsetHeight / 2);
			const { dispose } = os.popup(MkRippleEffect, { x, y }, {
				end: () => dispose(),
			});
		}
	}

	if (scheduledAt.value != null) {
		if (uploader.items.value.some(x => x.uploaded == null)) {
			await uploadFiles();

			// アップロード失敗したものがあったら中止
			if (uploader.items.value.some(x => x.uploaded == null)) {
				return;
			}
		}

		await postAsScheduled();
		clear();
		return;
	}

	if (props.mock) return;

	if (visibility.value === 'public' && (
		(useCw.value && cw.value != null && cw.value.trim() !== '' && isAnnoying(cw.value)) || // CWが迷惑になる場合
		((!useCw.value || cw.value == null || cw.value.trim() === '') && text.value != null && text.value.trim() !== '' && isAnnoying(text.value)) // CWが無い かつ 本文が迷惑になる場合
	)) {
		const { canceled, result } = await os.actions({
			type: 'warning',
			text: i18n.ts.thisPostMayBeAnnoying,
			actions: [{
				value: 'home',
				text: i18n.ts.thisPostMayBeAnnoyingHome,
				primary: true,
			}, {
				value: 'cancel',
				text: i18n.ts.thisPostMayBeAnnoyingCancel,
			}, {
				value: 'ignore',
				text: i18n.ts.thisPostMayBeAnnoyingIgnore,
			}],
		});

		if (canceled) return;
		if (result === 'cancel') return;
		if (result === 'home') {
			visibility.value = 'home';
		}
	}

	if (uploader.items.value.some(x => x.uploaded == null)) {
		await uploadFiles();

		// アップロード失敗したものがあったら中止
		if (uploader.items.value.some(x => x.uploaded == null)) {
			return;
		}
	}

	let postData = {
		text: text.value === '' ? null : text.value,
		fileIds: files.value.length > 0 ? files.value.map(f => f.id) : undefined,
		replyId: replyTargetNote.value ? replyTargetNote.value.id : undefined,
		renoteId: renoteTargetNote.value ? renoteTargetNote.value.id : quoteId.value ? quoteId.value : undefined,
		channelId: targetChannel.value ? targetChannel.value.id : undefined,
		poll: poll.value,
		cw: useCw.value ? cw.value ?? '' : null,
		localOnly: visibility.value === 'specified' ? false : localOnly.value,
		visibility: visibility.value,
		visibleUserIds: visibility.value === 'specified' ? visibleUsers.value.map(u => u.id) : undefined,
		reactionAcceptance: reactionAcceptance.value,
	};

	if (withHashtags.value && hashtags.value && hashtags.value.trim() !== '') {
		const hashtags_ = hashtags.value.trim().split(' ').map(x => x.startsWith('#') ? x : '#' + x).join(' ');
		if (!postData.text) {
			postData.text = hashtags_;
		} else {
			const postTextLines = postData.text.split('\n');
			if (postTextLines[postTextLines.length - 1].trim() === '') {
				postTextLines[postTextLines.length - 1] += hashtags_;
			} else {
				postTextLines[postTextLines.length - 1] += ' ' + hashtags_;
			}
			postData.text = postTextLines.join('\n');
		}
	}

	// plugin
	const notePostInterruptors = getPluginHandlers('note_post_interruptor');
	if (notePostInterruptors.length > 0) {
		for (const interruptor of notePostInterruptors) {
			try {
				postData = await interruptor.handler(deepClone(postData)) as typeof postData;
			} catch (err) {
				console.error(err);
			}
		}
	}

	let token: string | undefined = undefined;

	if (postAccount.value) {
		const storedAccounts = await getAccounts();
		const storedAccount = storedAccounts.find(x => x.id === postAccount.value?.id);
		if (storedAccount && storedAccount.token != null) {
			token = storedAccount.token;
		} else {
			await os.alert({
				type: 'error',
				text: 'cannot find the token of the selected account.',
			});
			return;
		}
	}

	posting.value = true;
	misskeyApi('notes/create', postData, token).then((res) => {
		ledger.value = null;
		if (props.freezeAfterPosted) {
			posted.value = true;
		} else {
			clear();
		}

		globalEvents.emit('notePosted', res.createdNote);

		nextTick(() => {
			deleteDraft();
			emit('posted');
			if (postData.text && postData.text !== '') {
				try {
					const hashtags_ = mfm.parse(postData.text).map(x => x.type === 'hashtag' && x.props.hashtag).filter(x => x) as string[];
					const history = readRecentHashtags();
					miLocalStorage.setItem('hashtags', JSON.stringify(unique(hashtags_.concat(history))));
				} catch (error) {
					console.warn('[MkPostForm] Failed to save recent hashtags', error);
				}
			}
			posting.value = false;
			postAccount.value = null;

			incNotesCount();
			if (notesCount === 1) {
				claimAchievement('notes1');
			}

			const text = postData.text ?? '';
			const lowerCase = text.toLowerCase();
			if ((lowerCase.includes('love') || lowerCase.includes('❤')) && lowerCase.includes('misskey')) {
				claimAchievement('iLoveMisskey');
			}
			if ([
				'https://youtu.be/Efrlqw8ytg4',
				'https://www.youtube.com/watch?v=Efrlqw8ytg4',
				'https://m.youtube.com/watch?v=Efrlqw8ytg4',

				'https://youtu.be/XVCwzwxdHuA',
				'https://www.youtube.com/watch?v=XVCwzwxdHuA',
				'https://m.youtube.com/watch?v=XVCwzwxdHuA',

				'https://open.spotify.com/track/3Cuj0mZrlLoXx9nydNi7RB',
				'https://open.spotify.com/track/7anfcaNPQWlWCwyCHmZqNy',
				'https://open.spotify.com/track/5Odr16TvEN4my22K9nbH7l',
				'https://open.spotify.com/album/5bOlxyl4igOrp2DwVQxBco',
			].some(url => text.includes(url))) {
				claimAchievement('brainDiver');
			}

			if (renoteTargetNote.value && (renoteTargetNote.value.userId === $i.id) && text.length > 0) {
				claimAchievement('selfQuote');
			}

			const date = new Date();
			const h = date.getHours();
			const m = date.getMinutes();
			const s = date.getSeconds();
			if (h >= 0 && h <= 3) {
				claimAchievement('postedAtLateNight');
			}
			if (m === 0 && s === 0) {
				claimAchievement('postedAt0min0sec');
			}

			if (serverDraftId.value != null) {
				misskeyApi('notes/drafts/delete', { draftId: serverDraftId.value });
			}
		});
	}).catch(err => {
		posting.value = false;
		// Keep the note, say why next to it, and offer Retry in place instead
		// of a modal alert that hides the text it is about.
		const message = typeof err?.message === 'string' && err.message !== '' ? err.message : i18n.ts.somethingHappened;
		const id = typeof (err as { id?: unknown } | null)?.id === 'string' ? ` (${(err as { id: string }).id})` : '';
		ledger.value = { kind: 'failed', reason: message + id };
	});
}

async function postAsScheduled() {
	if (props.mock) return;

	await saveServerDraft({
		isActuallyScheduled: true,
	});
}

function cancel() {
	emit('cancel');
}

function insertMention() {
	os.selectUser({ localOnly: localOnly.value, includeSelf: true }).then(user => {
		if (textareaEl.value == null) return;
		insertTextAtCursor(textareaEl.value, '@' + Misskey.acct.toString(user) + ' ');
	});
}

async function insertEmoji(ev: PointerEvent) {
	textAreaReadOnly.value = true;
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
			textAreaReadOnly.value = false;
			nextTick(() => {
				if (textareaEl.value) {
					textareaEl.value.focus();
					textareaEl.value.setSelectionRange(pos, posEnd);
				}
			});
		},
	);
}

async function insertMfmFunction(ev: PointerEvent) {
	if (textareaEl.value == null) return;
	let pos = textareaEl.value.selectionStart ?? 0;
	let posEnd = textareaEl.value.selectionEnd ?? text.value.length;
	mfmFunctionPicker(
		ev.currentTarget ?? ev.target,
		(tag) => {
			if (pos === posEnd) {
				text.value = `${text.value.substring(0, pos)}$[${tag} ]${text.value.substring(pos)}`;
				pos += tag.length + 3;
				posEnd = pos;
			} else {
				text.value = `${text.value.substring(0, pos)}$[${tag} ${text.value.substring(pos, posEnd)}]${text.value.substring(posEnd)}`;
				pos += tag.length + 3;
				posEnd = pos;
			}
		},
		() => {
			nextTick(() => {
				if (textareaEl.value) {
					textareaEl.value.focus();
					textareaEl.value.setSelectionRange(pos, posEnd);
				}
			});
		},
	);
}

function showActions(ev: PointerEvent) {
	os.popupMenu(postFormActions.map(action => ({
		text: action.title,
		action: () => {
			action.handler({
				text: text.value,
				cw: cw.value,
			}, (key, value) => {
				if (typeof key !== 'string' || typeof value !== 'string') return;
				if (key === 'text') { text.value = value; }
				if (key === 'cw') { useCw.value = value !== null; cw.value = value; }
			});
		},
	})), ev.currentTarget ?? ev.target);
}

const postAccount = ref<Misskey.entities.UserDetailed | null>(null);

async function openAccountMenu(ev: PointerEvent) {
	if (props.mock) return;

	function showDraftsDialog(scheduled: boolean) {
		const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkNoteDraftsDialog.vue')), {
			scheduled,
		}, {
			restore: async (draft: Misskey.entities.NoteDraft) => {
				text.value = draft.text ?? '';
				useCw.value = draft.cw != null;
				cw.value = draft.cw ?? null;
				visibility.value = draft.visibility;
				localOnly.value = draft.localOnly ?? false;
				files.value = draft.files ?? [];
				hashtags.value = draft.hashtag ?? '';
				if (draft.hashtag) withHashtags.value = true;
				if (draft.poll) {
					// 投票を一時的に空にしないと反映されないため
					poll.value = null;
					nextTick(() => {
						poll.value = {
							choices: draft.poll!.choices,
							multiple: draft.poll!.multiple,
							expiresAt: draft.poll!.expiresAt ? (new Date(draft.poll!.expiresAt)).getTime() : null,
							expiredAfter: null,
						};
					});
				}
				visibleUsers.value = [];
				if (draft.visibleUserIds != null && draft.visibleUserIds.length > 0) {
					misskeyApi('users/show', { userIds: draft.visibleUserIds }).then(users => {
						users.forEach(u => pushVisibleUser(u));
					});
				}
				quoteId.value = draft.renoteId ?? null;
				renoteTargetNote.value = draft.renote;
				replyTargetNote.value = draft.reply;
				reactionAcceptance.value = draft.reactionAcceptance;
				scheduledAt.value = draft.scheduledAt ?? null;
				if (draft.channel) targetChannel.value = draft.channel as unknown as Misskey.entities.Channel;

				serverDraftId.value = draft.id;
			},
			cancel: () => {

			},
			closed: () => {
				dispose();
			},
		});
	}

	const items = await getAccountMenu({
		withExtraOperation: false,
		includeCurrentAccount: true,
		active: postAccount.value != null ? postAccount.value.id : $i.id,
		onChoose: (account) => {
			if (account.id === $i.id) {
				postAccount.value = null;
			} else {
				postAccount.value = account;
			}
		},
	});

	os.popupMenu([{
		type: 'button',
		text: i18n.ts._drafts.listDrafts,
		icon: 'ti ti-cloud-download',
		action: () => {
			showDraftsDialog(false);
		},
	}, {
		type: 'button',
		text: i18n.ts._drafts.listScheduledNotes,
		icon: 'ti ti-clock-down',
		action: () => {
			showDraftsDialog(true);
		},
	}, { type: 'divider' }, ...items], (ev.currentTarget ?? ev.target ?? undefined) as HTMLElement | undefined);
}

function showPerUploadItemMenu(item: UploaderItem, ev: PointerEvent) {
	const menu = uploader.getMenu(item);
	os.popupMenu(menu, ev.currentTarget ?? ev.target);
}

function showPerUploadItemMenuViaContextmenu(item: UploaderItem, ev: PointerEvent) {
	const menu = uploader.getMenu(item);
	os.contextMenu(menu, ev);
}

async function schedule() {
	const { canceled, result } = await os.inputDatetime({
		title: i18n.ts.schedulePost,
	});
	if (canceled) return;
	if (result.getTime() <= Date.now()) return;

	scheduledAt.value = result.getTime();
}

//#region native toolbars
const classes = useCssModule();
const slotServices: PostFormServices = Object.freeze({
	slot: (() => {
		const slots = new Map<string, (element: HTMLElement | null) => void>();
		return (key: string, tooltip: string | null, clickAnime = false) => {
			let slot = slots.get(key);
			if (slot) return slot;
			let cleanup: (() => void) | undefined;
			slot = (element: HTMLElement | null) => {
				cleanup?.();
				cleanup = undefined;
				islandElements.value = { ...islandElements.value, [key]: element ?? undefined };
				if (element == null) return;
				const disposers: (() => void)[] = [];
				if (tooltip != null) disposers.push(attachTooltip(element, tooltip));
				if (clickAnime) {
					const directive = clickAnimeDirective as ObjectDirective<HTMLElement>;
					const binding = {} as DirectiveBinding<unknown>;
					// The directive reads the first child, which Mün appends after the ref.
					queueMicrotask(() => { if (element.isConnected) directive.mounted?.(element, binding, null as never, null); });
					disposers.push(() => directive.beforeUnmount?.(element, binding, null as never, null));
				}
				cleanup = () => disposers.forEach(dispose => dispose());
			};
			slots.set(key, slot);
			return slot;
		};
	})(),
});
// MFM, avatars and links in the target notes and preview use the note services.
const noop = () => {};
const islandServices: PostFormFullServices = Object.freeze({
	...createNoteServices({
		router: useRouter(),
		linkBehavior: inject<MkABehavior>('linkNavigationBehavior', null),
		inWindow: inject<boolean>('inWindow', false),
		actions: {
			ref: () => noop,
			reply: noop, renote: noop, toggleReact: noop, reactViaMfmEmoji: noop, showMenu: noop, clip: noop,
			showRenoteMenu: noop, openThread: noop, onPostClick: noop, onContextmenu: noop, setShowContent: noop,
			setCollapsed: noop, expandRenote: noop, unmute: noop, updateReaction: noop, registerGallery: noop,
			motion: createSnapshotChannel(true),
			live: createSnapshotChannel({ reactions: {}, reactionEmojis: {}, myReaction: null, reactionCount: 0, pollChoices: [] }),
		} satisfies NoteActionServices,
	}),
	slot: slotServices.slot,
});
const loadPostForm = () => import('@/hybrid/post-form.js').then(module => module.postForm);
const reportIslandError = (error: unknown) => console.error('Post form island failed', error);

const toolbarClasses = Object.freeze({ ...classes });
const headerInputs = computed<PostFormHeaderInputs>(() => Object.freeze({
	c: toolbarClasses,
	t: Object.freeze({ cancel: i18n.ts.cancel, account: i18n.ts.account, visibility: i18n.ts.visibility, disableFederation: i18n.ts._visibility.disableFederation, other: i18n.ts.other }),
	fixed: props.fixed,
	avatarUrl: (postAccount.value ?? $i).avatarUrl,
	visibility: visibility.value,
	visibilityName: i18n.ts._visibility[visibility.value],
	channelName: targetChannel.value?.name ?? null,
	localOnly: localOnly.value,
	canPost: canPost.value,
	posting: preparing.value || posting.value,
	posted: posted.value,
	submitText: submitText.value,
	submitIcon: submitIcon.value,
}));
const footerInputs = computed<PostFormFooterInputs>(() => Object.freeze({
	c: toolbarClasses,
	left: Object.freeze([
		{ key: 'uploadFile', text: i18n.ts.attachFile + ' (' + i18n.ts.upload + ')', icon: 'ti ti-photo-plus' },
		{ key: 'driveFile', text: i18n.ts.attachFile + ' (' + i18n.ts.fromDrive + ')', icon: 'ti ti-cloud-download' },
		{ key: 'togglePoll', text: i18n.ts.poll, icon: 'ti ti-chart-arrows', active: poll.value != null },
		{ key: 'toggleCw', text: i18n.ts.useCw, icon: 'ti ti-eye-off', active: useCw.value },
		{ key: 'toggleHashtags', text: i18n.ts.hashtags, icon: 'ti ti-hash', active: withHashtags.value },
		{ key: 'mention', text: i18n.ts.mention, icon: 'ti ti-at' },
		...(showAddMfmFunction.value ? [{ key: 'mfmFunction', text: i18n.ts.addMfmFunction, icon: 'ti ti-palette' }] : []),
		...(postFormActions.length > 0 ? [{ key: 'plugins', text: i18n.ts.plugins, icon: 'ti ti-plug' }] : []),
	]),
	right: Object.freeze([{ key: 'emoji', text: i18n.ts.emoji, icon: 'ti ti-mood-happy' }]),
}));

const hashtagsListId = `postFormHashtags-${Math.random().toString(36).slice(2)}`;

const targetsInputs = computed<PostFormTargetsInputs>(() => Object.freeze({
	c: toolbarClasses,
	t: Object.freeze({ quoteAttached: i18n.ts.quoteAttached, cancel: i18n.ts.cancel, recipient: i18n.ts.recipient, remove: i18n.ts.remove, add: i18n.ts.add }),
	quoted: quoteId.value != null,
	recipients: visibility.value === 'specified'
		? Object.freeze(visibleUsers.value.map(u => Object.freeze({ id: u.id, username: u.username, host: u.host != null ? toUnicode(u.host) : null })))
		: null,
}));
const editorInputs = computed<PostFormEditorInputs>(() => Object.freeze({
	c: toolbarClasses,
	t: Object.freeze({ annotation: i18n.ts.annotation, hashtags: i18n.ts.hashtags, note: i18n.ts.note, tooLong: i18n.ts.tooLong }),
	cw: cw.value ?? '',
	useCw: useCw.value,
	cwRemaining: maxCwTextLength - cwTextLength.value < 20 ? maxCwTextLength - cwTextLength.value : null,
	cwOver: cwTextLength.value > maxCwTextLength,
	text: text.value,
	textRemaining: maxTextLength.value - textLength.value < 100 ? maxTextLength.value - textLength.value : null,
	textOver: textLength.value > maxTextLength.value,
	disabled: preparing.value || posting.value || posted.value,
	readOnly: textAreaReadOnly.value,
	placeholder: placeholder.value,
	channelColor: targetChannel.value?.color ?? null,
	withHashtags: withHashtags.value,
	hashtags: hashtags.value ?? '',
	datalistId: hashtagsListId,
	recentHashtags: Object.freeze([...recentHashtags.value]),
}));

// Like v-model, write programmatic value changes to the field immediately so
// caret code (autocomplete, insertions) never races the island's next render.
for (const [source, element] of [[text, textareaEl], [cw, cwInputEl], [hashtags, hashtagsInputEl]] as const) {
	watch(source, value => {
		const field = element.value;
		if (field != null && field.value !== (value ?? '')) field.value = value ?? '';
	}, { flush: 'sync' });
}

// The fields arrive with the editor island, after this component mounts.
let autofocusPending = props.autofocus;
watch(textareaEl, element => {
	textAutocomplete?.detach();
	textAutocomplete = element ? new Autocomplete(element, text) : null;
	if (element && autofocusPending) {
		autofocusPending = false;
		focus();
	}
});
watch(cwInputEl, element => {
	cwAutocomplete?.detach();
	cwAutocomplete = element ? new Autocomplete(element, cw) : null;
});
watch(hashtagsInputEl, element => {
	hashtagAutocomplete?.detach();
	hashtagAutocomplete = element ? new Autocomplete(element, hashtags) : null;
});

// The restored-draft note has done its job once the person keeps writing.
function dismissRestored() {
	if (ledger.value?.kind === 'restored') ledger.value = null;
}

function onBodyEvent(name: string, payload: unknown) {
	switch (name) {
		case 'removeQuote': quoteId.value = null; renoteTargetNote.value = null; break;
		case 'removeRecipient': removeVisibleUser(payload as string); break;
		case 'addRecipient': addVisibleUser(); break;
		case 'text': text.value = payload as string; dismissRestored(); break;
		case 'cw': cw.value = payload as string; dismissRestored(); break;
		case 'hashtags': hashtags.value = payload as string; break;
		case 'keydown': onKeydown(payload as KeyboardEvent); break;
		case 'keyup': onKeyup(payload as KeyboardEvent); break;
		case 'paste': void onPaste(payload as ClipboardEvent); break;
		case 'compositionupdate': onCompositionUpdate(payload as CompositionEvent); break;
		case 'compositionend': onCompositionEnd(payload as CompositionEvent); break;
	}
}

function onToolbarEvent(name: string, payload: unknown) {
	const ev = payload as PointerEvent;
	switch (name) {
		case 'cancel': cancel(); break;
		case 'account': void openAccountMenu(ev); break;
		case 'visibility': setVisibility(); break;
		case 'localOnly': void toggleLocalOnly(); break;
		case 'other': showOtherSettings(); break;
		case 'post': void post(ev); break;
		case 'uploadFile': chooseFileFromPc(ev); break;
		case 'driveFile': chooseFileFromDrive(ev); break;
		case 'togglePoll': togglePoll(); break;
		case 'toggleCw': useCw.value = !useCw.value; break;
		case 'toggleHashtags': withHashtags.value = !withHashtags.value; break;
		case 'mention': insertMention(); break;
		case 'mfmFunction': void insertMfmFunction(ev); break;
		case 'plugins': showActions(ev); break;
		case 'emoji': void insertEmoji(ev); break;
	}
}
//#endregion

//#region native body
const targetShowContent = ref<Record<string, boolean>>({});
const previewShowContent = ref(false);

function cwSummary(text: string | null, files: readonly unknown[] | undefined, poll: unknown, quote = false): string {
	return [
		...(text ? [i18n.tsx._cw.chars({ count: text.length })] : []),
		...(quote ? [i18n.ts.quote] : []),
		...(files && files.length !== 0 ? [i18n.tsx._cw.files({ count: files.length })] : []),
		...(poll != null ? [i18n.ts.poll] : []),
	].join(' / ');
}

function targetNote(key: string, note: Misskey.entities.Note | null | undefined): PostFormTargetNote {
	const raw = note ? toRaw(note) : null;
	return Object.freeze({
		key,
		note: raw,
		showContent: raw ? targetShowContent.value[raw.id] ?? false : false,
		summary: raw ? cwSummary(raw.text, raw.files, raw.poll, raw.renoteId != null) : '',
		extra: raw ? [
			...(raw.files && raw.files.length > 0 ? [i18n.tsx._cw.files({ count: raw.files.length })] : []),
			...(raw.poll ? [i18n.ts.poll] : []),
		].join(' / ') || null : null,
	});
}

// The poll editor's expiration fields, kept beside the poll like MkPollEditor did.
const pollExpiration = ref({
	mode: 'infinite' as PostFormPollInputs['expiration'],
	atDate: formatDateTimeString(addTime(new Date(), 1, 'day'), 'yyyy-MM-dd'),
	atTime: '00:00',
	after: 0,
	unit: 'second' as PostFormPollInputs['unit'],
});
watch(poll, (value, old) => {
	if (value == null || old != null) return;
	const state = pollExpiration.value;
	if (value.expiresAt) {
		const expiresAt = new Date(value.expiresAt);
		pollExpiration.value = { ...state, mode: 'at', atDate: formatDateTimeString(expiresAt, 'yyyy-MM-dd'), atTime: formatDateTimeString(expiresAt, 'HH:mm') };
	} else if (typeof value.expiredAfter === 'number') {
		pollExpiration.value = { ...state, mode: 'after', after: value.expiredAfter / 1000, unit: 'second' };
	} else {
		pollExpiration.value = { ...state, mode: 'infinite' };
	}
}, { flush: 'sync' });

const unitMs = { second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 } as const;

function updatePoll(field: string, value: unknown) {
	const current = poll.value;
	if (current == null) return;
	let choices = current.choices;
	let multiple = current.multiple;
	const state = { ...pollExpiration.value };
	switch (field) {
		case 'choice': { const { i, value: text } = value as { i: number; value: string }; choices = choices.map((c, index) => index === i ? text : c); break; }
		case 'remove': choices = choices.filter((_, index) => index !== value); break;
		case 'add': if (choices.length < 10) choices = [...choices, '']; break;
		case 'multiple': multiple = value as boolean; break;
		case 'expiration': state.mode = value as PostFormPollInputs['expiration']; break;
		case 'atDate': state.atDate = value as string; break;
		case 'atTime': state.atTime = value as string; break;
		case 'after': state.after = value as number; break;
		case 'unit': state.unit = value as PostFormPollInputs['unit']; break;
	}
	pollExpiration.value = state;
	poll.value = {
		choices,
		multiple,
		expiresAt: state.mode === 'at' ? new Date(`${state.atDate} ${state.atTime}`).getTime() : null,
		expiredAfter: state.mode === 'after' ? Math.floor(state.after) * unitMs[state.unit] : null,
	};
}

const pollExpirationOptions = Object.freeze([
	{ label: i18n.ts._poll.infinite, value: 'infinite' },
	{ label: i18n.ts._poll.at, value: 'at' },
	{ label: i18n.ts._poll.after, value: 'after' },
]);
const pollUnitOptions = Object.freeze([
	{ label: i18n.ts._time.second, value: 'second' },
	{ label: i18n.ts._time.minute, value: 'minute' },
	{ label: i18n.ts._time.hour, value: 'hour' },
	{ label: i18n.ts._time.day, value: 'day' },
]);

const lowresNow = useLowresTime();
const relativeTimeLocale = { ago: i18n.tsx._ago, timeIn: i18n.tsx._timeIn, justNow: i18n.ts._ago.justNow };
const scheduledBanner = computed(() => {
	if (scheduledAt.value == null) return null;
	const time = `${dateTimeFormat.format(scheduledAt.value)} (${formatRelativeTime((lowresNow.value - scheduledAt.value) / 1000, relativeTimeLocale)})`;
	const [before, after] = i18n.ts.scheduleToPostOnX.split('{x}');
	return Object.freeze({ before: before ?? '', time, after: after ?? '' });
});

function fileIcon(type: string): string {
	if (type.startsWith('image/')) return 'ti ti-photo';
	if (type.startsWith('video/')) return 'ti ti-video';
	if (type.startsWith('audio/')) return 'ti ti-music';
	return 'ti ti-file';
}

const islandStrings = Object.freeze({
	cancel: i18n.ts.cancel, account: i18n.ts.account, visibility: i18n.ts.visibility, disableFederation: i18n.ts._visibility.disableFederation, other: i18n.ts.other,
	quoteAttached: i18n.ts.quoteAttached, recipient: i18n.ts.recipient, remove: i18n.ts.remove, add: i18n.ts.add,
	annotation: i18n.ts.annotation, hashtags: i18n.ts.hashtags, note: i18n.ts.note, tooLong: i18n.ts.tooLong,
	cwShow: i18n.ts._cw.show, cwHide: i18n.ts._cw.hide, deletedNote: i18n.ts.deletedNote,
	showHowToUse: i18n.ts._postForm.showHowToUse, close: i18n.ts.close, notSpecifiedMentionWarning: i18n.ts.notSpecifiedMentionWarning,
	tip: i18n.ts.tip, gotIt: i18n.ts.gotIt, uploaderTip: i18n.ts._postForm.uploaderTip, preprocessing: i18n.ts.preprocessing,
	pollNoOnlyOneChoice: i18n.ts._poll.noOnlyOneChoice, pollNoMore: i18n.ts._poll.noMore, pollCanMultipleVote: i18n.ts._poll.canMultipleVote,
	pollExpiration: i18n.ts._poll.expiration, pollDeadlineDate: i18n.ts._poll.deadlineDate, pollDeadlineTime: i18n.ts._poll.deadlineTime, pollDuration: i18n.ts._poll.duration,
	notSent: i18n.ts._compose.notSent, inputKept: i18n.ts._compose.inputKept, retry: i18n.ts.retry,
	draftRestored: i18n.ts._compose.draftRestored, clearDraft: i18n.ts._compose.clearDraft,
});

// The ledger line (see postFormLedgerView): a failed send or a restored draft.
const ledger = ref<{ kind: 'failed'; reason: string } | { kind: 'restored' } | null>(null);

const islandInputs = computed<PostFormInputs>(() => {
	const previewUser = postAccount.value ?? $i;
	const currentPoll = poll.value;
	return Object.freeze({
		c: toolbarClasses,
		t: islandStrings,
		settings: noteSettings.value,
		header: headerInputs.value,
		targets: Object.freeze({
			...targetsInputs.value,
			notes: Object.freeze([
				...(replyTargetNote.value ? [targetNote('reply', replyTargetNote.value)] : []),
				...(renoteTargetNote.value ? [targetNote('renote', renoteTargetNote.value)] : []),
			]),
		}),
		banners: Object.freeze({
			howToUse: !store.r.tips.value.postForm,
			scheduled: scheduledBanner.value,
			missingMention: hasNotSpecifiedMentions.value,
		}),
		editor: editorInputs.value,
		footer: footerInputs.value,
		files: Object.freeze(files.value.map(file => Object.freeze({
			id: file.id, name: file.name, label: i18n.tsx._compose.openFile({ name: file.name }), comment: file.comment, thumbnailUrl: file.thumbnailUrl, icon: fileIcon(file.type), isSensitive: file.isSensitive,
		}))),
		uploader: Object.freeze({
			tip: !store.r.tips.value.postFormUploader,
			items: Object.freeze(uploader.items.value.map(item => {
				const name = getUploadName(item);
				const dot = name.lastIndexOf('.');
				return Object.freeze({
					id: item.id,
					baseName: dot === -1 ? name : name.substring(0, dot),
					extension: dot === -1 ? null : name.substring(dot),
					type: item.file.type,
					size: item.compressedSize
						? `(${i18n.tsx._uploader.compressedToX({ x: bytes(item.compressedSize) })} = ${i18n.tsx._uploader.savedXPercent({ x: Math.round((1 - item.compressedSize / item.file.size) * 100) })})`
						: bytes(item.file.size),
					thumbnail: item.thumbnail,
					openLabel: i18n.tsx._compose.openFile({ name }),
					isSensitive: item.isSensitive ?? false,
					preprocessing: item.preprocessing,
					uploading: item.uploading,
					uploaded: item.uploaded != null,
					failed: item.uploadFailed,
					progress: item.progress != null ? `${item.progress.value / item.progress.max * 100}%` : '0%',
					preprocessProgress: item.preprocessProgress != null ? `${item.preprocessProgress * 100}%` : '100%',
				});
			})),
		}),
		poll: currentPoll == null ? null : Object.freeze({
			idPrefix: `${hashtagsListId}-poll`,
			choices: Object.freeze([...currentPoll.choices]),
			placeholders: Object.freeze(currentPoll.choices.map((_, i) => i18n.tsx._poll.choiceN({ n: i + 1 }))),
			multiple: currentPoll.multiple,
			expiration: pollExpiration.value.mode,
			expirationOptions: pollExpirationOptions,
			atDate: pollExpiration.value.atDate,
			atTime: pollExpiration.value.atTime,
			after: pollExpiration.value.after,
			unit: pollExpiration.value.unit,
			unitOptions: pollUnitOptions,
		}),
		preview: showPreview.value ? Object.freeze({
			user: toRaw(previewUser),
			text: text.value.trim(),
			cw: cw.value,
			useCw: useCw.value,
			showContent: previewShowContent.value,
			summary: cwSummary(text.value.trim(), files.value, currentPoll),
		}) : null,
		ledger: ledger.value == null ? null
			: ledger.value.kind === 'failed' ? Object.freeze({ kind: 'failed' as const, reason: ledger.value.reason, busy: preparing.value || posting.value })
			: Object.freeze({ kind: 'restored' as const }),
	});
});

function onIslandEvent(name: string, payload: unknown) {
	switch (name) {
		case 'toggleTargetCw': {
			const id = payload as string;
			targetShowContent.value = { ...targetShowContent.value, [id]: !targetShowContent.value[id] };
			return;
		}
		case 'togglePreviewCw': previewShowContent.value = !previewShowContent.value; return;
		case 'showTour': showTour(); return;
		case 'closeHowToUse': closeTip('postForm'); return;
		case 'cancelSchedule': cancelSchedule(); return;
		case 'addMissingMention': addMissingMention(); return;
		case 'sortFiles': {
			const { from, to, keyboard } = payload as { from: string; to: string; keyboard?: boolean };
			const list = [...files.value];
			const fromIndex = list.findIndex(f => f.id === from);
			const toIndex = list.findIndex(f => f.id === to);
			if (fromIndex === -1 || toIndex === -1) return;
			list.splice(toIndex, 0, ...list.splice(fromIndex, 1));
			files.value = list;
			// Moving a keyed tile can drop focus; keep the keyboard user on it.
			if (keyboard) {
				void nextTick(() => {
					const tile = window.document.querySelector<HTMLElement>(`[data-file-id="${CSS.escape(from)}"]`);
					if (tile != null && window.document.activeElement !== tile) tile.focus();
				});
			}
			return;
		}
		case 'retry': void post(payload as PointerEvent); return;
		case 'clearDraft': {
			clear();
			deleteDraft();
			ledger.value = null;
			focus();
			return;
		}
		case 'fileMenu': {
			const { id, event } = payload as { id: string; event: MouseEvent | KeyboardEvent };
			const file = files.value.find(f => f.id === id);
			if (file) showAttachMenu(file, files.value, event, { mock: props.mock, detach: detachFile, changeSensitive: updateFileSensitive, changeName: updateFileName });
			return;
		}
		case 'closeUploaderTip': closeTip('postFormUploader'); return;
		case 'tipMenu': {
			const ev = payload as PointerEvent;
			os.popupMenu([{ icon: 'ti ti-bulb-off', text: i18n.ts.hideAllTips, danger: true, action: () => { hideAllTips(); os.success(); } }], ev.currentTarget ?? ev.target);
			return;
		}
		case 'uploaderMenu':
		case 'uploaderContextmenu': {
			const { id, event } = payload as { id: string; event: PointerEvent };
			const item = uploader.items.value.find(i => i.id === id);
			if (item == null) return;
			if (name === 'uploaderMenu') showPerUploadItemMenu(item, event);
			else if (window.getSelection()?.toString() === '') showPerUploadItemMenuViaContextmenu(item, event);
			return;
		}
		case 'uploaderThumbnail': void openUploadPreview(payload as string); return;
		case 'poll': { const { field, value } = payload as { field: string; value: unknown }; updatePoll(field, value); return; }
	}
	onBodyEvent(name, payload);
	onToolbarEvent(name, payload);
}

async function openUploadPreview(id: string) {
	const item = uploader.items.value.find(i => i.id === id);
	if (item == null || !isPreviewable(item.file.type)) return;
	const contents = uploader.items.value
		.filter(i => isPreviewable(i.file.type))
		.map<Content>(i => ({ id: i.id, type: getType(i.file.type), url: i.objectUrl, thumbnailUrl: i.thumbnail, filename: getUploadName(i) }));
	const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkLightbox.vue').then(x => x.default), {
		defaultIndex: contents.findIndex(content => content.id === id),
		contents,
	}, {
		closed: () => dispose(),
	});
}
//#endregion

function cancelSchedule() {
	scheduledAt.value = null;
}

function showTour() {
	if (textareaEl.value == null ||
		footerEl.value == null ||
		accountMenuEl.value == null ||
		visibilityButton.value == null ||
		otherSettingsButton.value == null ||
		submitButtonEl.value == null) {
		return;
	}

	startTour([{
		element: textareaEl.value,
		title: i18n.ts._postForm._howToUse.content_title,
		description: i18n.ts._postForm._howToUse.content_description,
	}, {
		element: footerEl.value,
		title: i18n.ts._postForm._howToUse.toolbar_title,
		description: i18n.ts._postForm._howToUse.toolbar_description,
	}, {
		element: accountMenuEl.value,
		title: i18n.ts._postForm._howToUse.account_title,
		description: i18n.ts._postForm._howToUse.account_description,
	}, {
		element: visibilityButton.value,
		title: i18n.ts._postForm._howToUse.visibility_title,
		description: i18n.ts._postForm._howToUse.visibility_description,
	}, {
		element: otherSettingsButton.value,
		title: i18n.ts._postForm._howToUse.menu_title,
		description: i18n.ts._postForm._howToUse.menu_description,
	}, {
		element: submitButtonEl.value,
		title: i18n.ts._postForm._howToUse.submit_title,
		description: i18n.ts._postForm._howToUse.submit_description,
	}]).then(() => {
		closeTip('postForm');
	});
}

onMounted(() => {
	if (props.autofocus) {
		focus();

		nextTick(() => {
			focus();
		});
	}

	nextTick(() => {
		// 書きかけの投稿を復元
		if (!props.instant && !props.mention && !props.specified && !props.mock) {
			const draft = readStoredDrafts()[draftKey.value];
			if (draft != null) {
				text.value = draft.data.text;
				useCw.value = draft.data.useCw;
				cw.value = draft.data.cw;
				visibility.value = draft.data.visibility;
				localOnly.value = draft.data.localOnly;
				files.value = (draft.data.files || []).filter(draftFile => draftFile);
				if (draft.data.poll) {
					poll.value = draft.data.poll;
				}
				if (draft.data.visibleUserIds) {
					misskeyApi('users/show', { userIds: draft.data.visibleUserIds }).then(users => {
						users.forEach(u => pushVisibleUser(u));
					});
				}
				quoteId.value = draft.data.quoteId;
				reactionAcceptance.value = draft.data.reactionAcceptance;
				scheduledAt.value = draft.data.scheduledAt ?? null;
				// Closing never asks; reopening says the words were kept.
				if (draft.data.text.trim() !== '' || files.value.length > 0 || poll.value != null || (draft.data.cw ?? '') !== '') {
					ledger.value = { kind: 'restored' };
				}
			}
		}

		// 削除して編集
		if (props.initialNote) {
			const init = props.initialNote;
			text.value = init.text ? init.text : '';
			useCw.value = init.cw != null;
			cw.value = init.cw ?? null;
			visibility.value = init.visibility;
			localOnly.value = init.localOnly ?? false;
			files.value = init.files ?? [];
			if (init.poll) {
				poll.value = {
					choices: init.poll.choices.map(x => x.text),
					multiple: init.poll.multiple,
					expiresAt: init.poll.expiresAt ? (new Date(init.poll.expiresAt)).getTime() : null,
					expiredAfter: null,
				};
			}
			if (init.visibleUserIds) {
				misskeyApi('users/show', { userIds: init.visibleUserIds }).then(users => {
					users.forEach(u => pushVisibleUser(u));
				});
			}
			quoteId.value = renoteTargetNote.value ? renoteTargetNote.value.id : null;
			reactionAcceptance.value = init.reactionAcceptance;
		}

		nextTick(() => watchForDraft());
	});
});

onBeforeUnmount(() => {
	if (missingMentionCheckTimer != null) window.clearTimeout(missingMentionCheckTimer);
	if (draftSaveTimer != null) {
		window.clearTimeout(draftSaveTimer);
		draftSaveTimer = null;
		saveDraft();
	}
	uploader.abortAll();
	if (textAutocomplete) {
		textAutocomplete.detach();
	}
	if (cwAutocomplete) {
		cwAutocomplete.detach();
	}
	if (hashtagAutocomplete) {
		hashtagAutocomplete.detach();
	}
});

async function canClose() {
	if (!uploader.allItemsUploaded.value) {
		const { canceled } = await os.confirm({
			type: 'question',
			text: i18n.ts._postForm.quitInspiteOfThereAreUnuploadedFilesConfirm,
			okText: i18n.ts.yes,
			cancelText: i18n.ts.no,
		});
		if (canceled) return false;
	}

	return true;
}

defineExpose({
	clear,
	abortUploader: () => uploader.abortAll(),
	canClose,
});
</script>

<style lang="scss" module>
.root {
	position: relative;
	container-type: inline-size;
}

//#region header
@keyframes ellipsis {
	0%, 80%, 100% { opacity: 1; }
	40% { opacity: 0; }
}

.ellipsisDot {
	animation: ellipsis 1.4s infinite ease-in-out both;

	&:nth-child(2) { animation-delay: 0.16s; }
	&:nth-child(3) { animation-delay: 0.32s; }
}

.header {
	z-index: 1000;
	min-height: 50px;
	display: flex;
	flex-wrap: nowrap;
	gap: 4px;
}

.headerLeft {
	display: flex;
	flex: 1;
	flex-wrap: nowrap;
	align-items: center;
	gap: 6px;
	padding-left: 12px;
}

.cancel {
	padding: 8px;
}

.avatar {
	display: block;
	width: 28px;
	height: 28px;
	margin: auto;
	object-fit: cover;
}

.headerRight {
	display: flex;
	min-height: 48px;
	font-size: 0.9em;
	flex-wrap: nowrap;
	align-items: center;
	margin-left: auto;
	gap: 4px;
	overflow: clip;
	padding-left: 4px;
}

.submit {
	margin: 12px 12px 12px 6px;
	vertical-align: bottom;

	&:focus-visible {
		outline: none;

		> .submitInner {
			outline: 2px solid var(--MI_THEME-fgOnAccent);
			outline-offset: -4px;
		}
	}

	&:disabled {
		opacity: 0.7;
	}

	&.posting {
		cursor: wait;
	}

	&:not(:disabled):hover {
		> .submitInner {
			background: linear-gradient(90deg, hsl(from var(--MI_THEME-accent) h s calc(l + 5)), hsl(from var(--MI_THEME-accent) h s calc(l + 5)));
		}
	}

	&:not(:disabled):active {
		> .submitInner {
			background: linear-gradient(90deg, hsl(from var(--MI_THEME-accent) h s calc(l + 5)), hsl(from var(--MI_THEME-accent) h s calc(l + 5)));
		}
	}
}

.colorBar {
	position: absolute;
	top: 0px;
	left: 12px;
	width: 5px;
	height: 100% ;
	border-radius: 999px;
	pointer-events: none;
}

.submitInner {
	padding: 0 12px;
	line-height: 34px;
	font-weight: bold;
	border-radius: 6px;
	min-width: 90px;
	box-sizing: border-box;
	color: var(--MI_THEME-fgOnAccent);
	background: linear-gradient(90deg, var(--MI_THEME-buttonGradateA), var(--MI_THEME-buttonGradateB));
}

.headerRightItem {
	margin: 0;
	padding: 8px;
	border-radius: 6px;

	&:hover {
		background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.05));
	}

	&:disabled {
		background: none;
	}

	&.danger {
		color: var(--MI_THEME-error);
	}
}

.headerRightButtonText {
	padding-left: 6px;
}

.visibility {
	overflow: clip;
	text-overflow: ellipsis;
	white-space: nowrap;
	max-width: 210px;

	&:enabled {
		> .headerRightButtonText {
			opacity: 0.8;
		}
	}
}
//#endregion

.preview {
	padding: 16px 20px 0 20px;
	min-height: 75px;
	max-height: 150px;
	overflow: auto;
	background-size: auto auto;
}

html[data-color-scheme=dark] .preview {
	background-image: repeating-linear-gradient(135deg, transparent, transparent 5px, #0004 5px, #0004 10px);
}

html[data-color-scheme=light] .preview {
	background-image: repeating-linear-gradient(135deg, transparent, transparent 5px, #00000005 5px, #00000005 10px);
}

.targetNote {
	padding: 0 20px 16px 20px;
}

.withQuote {
	margin: 0 0 8px 0;
	color: var(--MI_THEME-accent);
}

.toSpecified {
	padding: 6px 24px;
	margin-bottom: 8px;
	overflow: auto;
	white-space: nowrap;
}

.visibleUsers {
	display: inline;
	top: -1px;
	font-size: 14px;
}

.visibleUser {
	margin-right: 14px;
	padding: 8px 0 8px 8px;
	border-radius: 8px;
	background: light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1));
}

.hasNotSpecifiedMentions {
	margin: 0 20px 16px 20px;
}

.scheduledAt {
	margin: 0 20px 16px 20px;
}

.showHowToUse {
	margin: 0 20px 16px 20px;
}

.cw,
.hashtags,
.text {
	display: block;
	box-sizing: border-box;
	padding: 0 24px;
	margin: 0;
	width: 100%;
	font-size: 110%;
	border: none;
	border-radius: 0;
	background: transparent;
	color: var(--MI_THEME-fg);
	font-family: inherit;

	&:focus {
		outline: 2px solid currentColor;
		outline-offset: -2px;
		border-radius: 6px;
	}

	&:disabled {
		opacity: 0.5;
	}
}

.cwOuter {
	width: 100%;
	position: relative;
}

.cw {
	z-index: 1;
	padding-bottom: 8px;
	border-bottom: solid 0.5px var(--MI_THEME-divider);
}

.hashtagsOuter {
	border-top: solid 0.5px var(--MI_THEME-divider);
}

.hashtags {
	z-index: 1;
	padding-bottom: 8px;
}

// A print-form label: always visible above its field, never a placeholder.
.fieldLabel {
	display: block;
	padding: 6px 24px 2px 24px;
	font-size: 0.8em;
	color: color(from var(--MI_THEME-fg) srgb r g b / 0.75);
	user-select: none;
}

// The ledger line: one quiet row above the toolbar, only when it has news.
.ledger {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0 8px;
	margin: 8px 16px 0 16px;
	padding: 0 0 0 12px;
	font-size: 0.9em;
	border-radius: 8px;
	background: light-dark(rgba(0, 0, 0, 0.04), rgba(255, 255, 255, 0.05));
}

.ledgerFailed {
	color: var(--MI_THEME-error);
	background: color(from var(--MI_THEME-error) srgb r g b / 0.08);
}

.ledgerIcon {
	flex-shrink: 0;
}

.ledgerText {
	flex: 1 1 12em;
	min-width: 0;
	padding: 8px 0;
	overflow-wrap: anywhere;
}

.ledgerAction {
	min-height: 44px;
	padding: 0 12px;
	font-weight: bold;
	color: inherit;
	border-radius: 8px;

	&:hover {
		background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.05));
	}

	&:focus-visible {
		outline: 2px solid currentColor;
		outline-offset: -2px;
	}

	&:disabled {
		opacity: 0.5;
	}
}

.textOuter {
	width: 100%;
	position: relative;

	&.withCw {
		padding-top: 8px;
	}
}

.text {
	max-width: 100%;
	min-width: 100%;
	width: 100%;
	min-height: 90px;
	max-height: 500px;
	field-sizing: content;
}

.footer {
	display: flex;
	padding: 0 16px 16px 16px;
	font-size: 1em;
}

.footerLeft {
	flex: 1;
	display: grid;
	grid-auto-flow: row;
	grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
	grid-auto-rows: 44px;
}

.footerRight {
	flex: 0;
	margin-left: auto;
	display: grid;
	grid-auto-flow: row;
	grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
	grid-auto-rows: 44px;
	direction: rtl;
}

.footerButton {
	display: inline-block;
	padding: 0;
	margin: 0;
	font-size: 1em;
	width: auto;
	height: 100%;
	border-radius: 6px;

	&:hover {
		background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.05));
	}

	&.footerButtonActive {
		background: var(--MI_THEME-accentedBg);
		box-shadow: inset 0 -3px currentColor;
	}
}

.previewButtonActive {
	color: var(--MI_THEME-accent);
}

@container (max-width: 500px) {
	.headerRight {
		font-size: .9em;
	}

	.headerRightButtonText {
		display: none;
	}

	.visibility {
		overflow: initial;
	}

	.submit {
		margin: 8px 8px 8px 4px;
	}

	.toSpecified {
		padding: 6px 16px;
	}

	.preview {
		padding: 16px 14px 0 14px;
	}
	.cw,
	.hashtags,
	.text {
		padding: 0 16px;
	}

	.text {
		min-height: 80px;
	}

	.footer {
		padding: 0 8px 8px 8px;
	}
}

@container (max-width: 350px) {
	.footer {
		font-size: 0.9em;
	}

	.footerLeft {
		grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
	}

	.footerRight {
		grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
	}

	.headerRight {
		gap: 0;
	}

}

//#region native body
.cwButton {
	display: block;
	width: 100%;
	margin: 4px 0;
	padding: 6px 12px;
	border-radius: 999px;
	font-size: 0.85em;
	background: var(--MI_THEME-buttonBg);

	&:hover {
		background: var(--MI_THEME-buttonHoverBg);
	}
}

.simpleNote {
	display: flex;
	font-size: 0.95em;
}

.simpleAvatar {
	flex-shrink: 0;
	width: 40px;
	height: 40px;
	margin: 0 10px 0 0;
}

.simpleMain {
	flex: 1;
	min-width: 0;
}

.simpleHeader {
	display: flex;
	align-items: baseline;
	gap: 0.5em;
	margin-bottom: 2px;
	white-space: nowrap;
	overflow: hidden;
}

.simpleName {
	font-weight: bold;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
}

.simpleAcct {
	opacity: 0.7;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
}

.simpleTime {
	margin-left: auto;
	opacity: 0.7;
	font-size: 0.9em;
}

.simpleCw {
	cursor: default;
	display: block;
	margin: 0;
	padding: 0;
	overflow-wrap: break-word;
}

.simpleText {
	cursor: default;
	overflow-wrap: break-word;
}

.deletedNote {
	text-align: center;
	--color: light-dark(rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.15));
	background-image: repeating-linear-gradient(135deg, transparent, transparent 10px, var(--color) 4px, var(--color) 14px);
	border-radius: 8px;
	margin: 0 20px 16px 20px;
	padding: 8px;
}

.info {
	display: flex;
	align-items: center;
	padding: 12px 14px;
	font-size: 90%;
	background: var(--MI_THEME-infoBg);
	color: var(--MI_THEME-infoFg);
	border-radius: var(--MI-radius);
}

.infoWarn {
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}

.infoIcon {
	margin-right: 4px;
}

.infoClose {
	margin-left: auto;
	padding: 4px;
}

.attaches {
	padding: 8px 16px;
	position: relative;
}

.attachFiles {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.attachFile {
	position: relative;
	width: 64px;
	height: 64px;
	border-radius: 4px;
	overflow: hidden;
	cursor: move;

	&:focus-visible {
		outline-offset: 4px;
	}
}

.attachThumbnail {
	display: flex;
	width: 100%;
	height: 100%;
	object-fit: cover;
	pointer-events: none;
	background: var(--MI_THEME-panel);
	color: var(--MI_THEME-fg);
}

.attachIcon {
	margin: auto;
	font-size: 1.5em;
	opacity: 0.7;
}

.attachSensitive {
	display: flex;
	position: absolute;
	inset: 0;
	z-index: 2;
	pointer-events: none;
	background: rgba(17, 17, 17, .7);
	color: #fff;

	> i {
		margin: auto;
	}
}

.attachRemain {
	position: absolute;
	top: 8px;
	right: 8px;
	margin: 0;
	font-size: 90%;
}

.attachExceeded {
	color: var(--MI_THEME-error);
}

.tip {
	margin-bottom: 8px;
	padding: 12px 14px;
	font-size: 90%;
	background: var(--MI_THEME-infoBg);
	color: var(--MI_THEME-infoFg);
	border-radius: var(--MI-radius);
}

.tipGotIt {
	padding: 4px 12px;
	border-radius: 999px;
	font-size: 0.9em;
}

@keyframes spin {
	to { transform: rotate(360deg); }
}

.spin {
	display: inline-block;
	margin-left: 0.5em;
	animation: spin 1s linear infinite;
}

.uploaderItem {
	position: relative;
	border-radius: 10px;
	overflow: clip;
	background: var(--MI_THEME-panel);

	&::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		width: var(--p);
		height: 100%;
		background: color(from var(--MI_THEME-accent) srgb r g b / 0.5);
		transition: width 0.2s ease, left 0.2s ease;
	}
}

.uploaderItemWaiting::after {
	--c: color(from var(--MI_THEME-accent) srgb r g b / 0.25);
	content: '';
	position: absolute;
	top: 0;
	left: 0;
	width: var(--pp, 100%);
	height: 100%;
	background: linear-gradient(-45deg, transparent 25%, var(--c) 25%, var(--c) 50%, transparent 50%, transparent 75%, var(--c) 75%, var(--c));
	background-size: 25px 25px;
	animation: stripe .8s infinite linear;
}

.uploaderItemCompleted {
	&::before {
		left: 100%;
	}

	.uploaderBody {
		color: var(--MI_THEME-accent);
	}
}

.uploaderItemFailed .uploaderBody {
	color: var(--MI_THEME-error);
}

@keyframes stripe {
	0% { background-position-x: 0; }
	100% { background-position-x: -25px; }
}

.uploaderItemInner {
	position: relative;
	z-index: 1;
	padding: 8px 16px;
	display: flex;
	align-items: center;
	gap: 12px;
}

.uploaderMenuButton {
	width: 36px;
	height: 36px;
	border-radius: 999px;
	background: var(--MI_THEME-buttonBg);
}

.uploaderThumbnail {
	flex-shrink: 0;
	width: 70px;
	height: 70px;
	background-color: var(--MI_THEME-bg);
	background-size: contain;
	background-position: center;
	background-repeat: no-repeat;
	border-radius: 6px;

	&:focus-visible {
		outline: 2px solid var(--MI_THEME-accent);
		outline-offset: 2px;
	}
}

.uploaderBody {
	flex: 1;
	min-width: 0;
}

.uploaderName {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.uploaderInfo {
	opacity: 0.7;
	margin-top: 4px;
	font-size: 90%;
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.uploaderStatus {
	font-size: 28px;
}

.uploaderSuccess {
	color: var(--MI_THEME-success);
}

.uploaderError {
	color: var(--MI_THEME-error);
}

@container (max-width: 500px) {
	.uploaderItemInner {
		flex-direction: column;
		gap: 8px;
	}

	.uploaderBody {
		font-size: 90%;
		text-align: center;
		width: 100%;
	}

	.uploaderItemAction {
		position: absolute;
		top: 8px;
		left: 8px;
	}

	.uploaderInfo {
		justify-content: center;
	}

	.uploaderStatus {
		position: absolute;
		top: 8px;
		right: 8px;
	}
}

.poll {
	padding: 8px 16px;
}

.pollCaution {
	margin: 0 0 8px 0;
	font-size: 0.8em;
	color: var(--MI_THEME-error);

	> i {
		margin-right: 4px;
	}
}

.pollChoices {
	margin: 0;
	padding: 0;
	list-style: none;

	> li {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 8px 0;

		> input {
			flex: 1;
		}

		> button {
			width: 44px;
			min-height: 36px;
			padding: 4px 0;
		}
	}
}

.pollChoiceLabel {
	flex-shrink: 0;
	min-width: 4.5em;
	font-size: 0.8em;
	white-space: nowrap;
	color: color(from var(--MI_THEME-fg) srgb r g b / 0.75);
}

.pollInput {
	box-sizing: border-box;
	min-width: 0;
	height: 36px;
	padding: 0 10px;
	font: inherit;
	font-size: 0.9em;
	color: var(--MI_THEME-fg);
	background: var(--MI_THEME-panel);
	border: solid 1px var(--MI_THEME-divider);
	border-radius: 6px;
	outline: none;

	&:focus {
		border-color: var(--MI_THEME-accent);
	}
}

.pollAdd {
	margin: 8px 0;
	padding: 8px 16px;
	border-radius: 6px;
	background: var(--MI_THEME-buttonBg);

	&:disabled {
		opacity: 0.5;
	}
}

.pollSwitch {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 8px 0;
}

.pollExpiration {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	margin: 16px 8px 0;
}

.pollExpirationDetail {
	display: flex;
	flex-grow: 9999;
	align-items: end;
	gap: 4px;
}

.pollField {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 4px;
}

.pollLabel {
	font-size: 0.85em;
	opacity: 0.8;
}
//#endregion
</style>
