<!--
SPDX-FileCopyrightText: Misutgaru contributors
SPDX-License-Identifier: AGPL-3.0-only
-->
<template>
<MkModal ref="modal" preferType="dialog" zPriority="high" :returnFocusTo="returnFocusTo" @click="close" @esc="close" @closed="emit('closed')">
	<div :class="c.host">
		<div v-if="!islandReady && !islandFailed" class="_popup" style="padding: 24px;">
			<p role="status">{{ i18n.ts.loading }}</p>
			<MkButton inline @click="close">{{ i18n.ts.close }}</MkButton>
		</div>
		<MunIsland v-if="!islandFailed" :load="loadPicker" :inputs="inputs" @event="onEvent" @ready="islandReady = true" @error="onIslandError"/>
		<div v-else class="_popup" style="padding: 24px;" role="alert">
			<p>{{ i18n.ts.somethingHappened }}</p>
			<MkButton inline @click="islandFailed = false">{{ i18n.ts.retry }}</MkButton>
			<MkButton inline @click="close">{{ i18n.ts.close }}</MkButton>
		</div>
	</div>
</MkModal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, useTemplateRef } from 'vue';
import type * as Misskey from 'misskey-js';
import type { MediaDownloadInputs } from '@/hybrid/media-download.js';
import MkModal from '@/components/MkModal.vue';
import MunIsland from '@/components/MunIsland.vue';
import MkButton from '@/components/MkButton.vue';
import c from '@/components/MkMediaDownload.module.scss';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import bytes from '@/filters/bytes.js';
import { shouldHideFileByDefault } from '@/utility/sensitive-file.js';
import { getStaticImageUrl } from '@/utility/media-proxy.js';
import { downloadMedia } from '@/utility/download-media.js';

const props = defineProps<{ files: Misskey.entities.DriveFile[]; returnFocusTo?: HTMLElement | null }>();
const emit = defineEmits<{ closed: [] }>();
const modal = useTemplateRef('modal');
const titleId = useId();
const descriptionId = useId();
// Keep the reviewed scope fixed even if the underlying note streams an update.
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const files = [...new Map(props.files.map(file => [file.id, file])).values()];
const selected = ref(new Set(files.map(file => file.id)));
const states = ref<Record<string, 'idle' | 'pending' | 'sent' | 'failed'>>({});
const busy = ref(false);
const islandReady = ref(false);
const islandFailed = ref(false);
const abort = new AbortController();
let closing = false;
const loadPicker = () => import('@/hybrid/media-download.js').then(module => module.mediaDownload);
const available = computed(() => files.filter(file => states.value[file.id] !== 'sent'));
const selectedCount = computed(() => available.value.filter(file => selected.value.has(file.id)).length);
const inputs = computed<MediaDownloadInputs>(() => Object.freeze({
	titleId, descriptionId, busy: busy.value, selectedCount: selectedCount.value,
	allSelected: available.value.length > 0 && selectedCount.value === available.value.length,
	status: busy.value ? i18n.ts._mediaDownload.downloading :
	Object.values(states.value).some(state => state === 'sent' || state === 'failed') ? i18n.tsx._mediaDownload.results({
		sent: Object.values(states.value).filter(state => state === 'sent').length,
		failed: Object.values(states.value).filter(state => state === 'failed').length,
	}) :
	i18n.tsx._mediaDownload.selectedCount({ count: selectedCount.value }),
	files: Object.freeze(files.map(file => {
		const hidden = shouldHideFileByDefault(file);
		const thumbnail = !hidden && /^(image|video)\//.test(file.type) ? file.thumbnailUrl : null;
		return Object.freeze({
			id: file.id, name: file.name, url: file.url,
			detail: [file.type, bytes(file.size), hidden && file.isSensitive ? i18n.ts.sensitive : null].filter(Boolean).join(' · '),
			icon: hidden ? 'ti-eye-off' : file.type.startsWith('image/') ? 'ti-photo' : file.type.startsWith('video/') ? 'ti-video' : file.type.startsWith('audio/') ? 'ti-file-music' : 'ti-file',
			thumbnail: thumbnail && prefer.s.disableShowingAnimatedImages ? getStaticImageUrl(thumbnail) : thumbnail,
			selected: selected.value.has(file.id), state: states.value[file.id] ?? 'idle',
		});
	})),
	labels: Object.freeze({
		title: i18n.ts._mediaDownload.title, description: i18n.ts._mediaDownload.description,
		selectAll: i18n.ts._mediaDownload.selectAll, clearSelection: i18n.ts._mediaDownload.clearSelection,
		download: i18n.tsx._mediaDownload.downloadSelected({ count: selectedCount.value }),
		close: busy.value ? i18n.ts._mediaDownload.stopAndClose : i18n.ts.close,
		pending: i18n.ts._mediaDownload.downloading, sent: i18n.ts._mediaDownload.sent,
		failed: i18n.ts._mediaDownload.failed, openOriginal: i18n.ts._mediaDownload.openOriginal,
		empty: i18n.ts._mediaDownload.empty,
	}),
}));

function onIslandError(error: unknown) {
	console.error('Media picker failed to mount', error);
	islandFailed.value = true;
}

function close() {
	if (closing) return;
	closing = true;
	abort.abort();
	modal.value?.close();
}

function onEvent(name: string, payload: unknown) {
	if (name === 'close') { close(); return; }
	if (busy.value || closing) return;
	if (name === 'toggle' && typeof payload === 'string' && available.value.some(file => file.id === payload)) {
		if (selected.value.has(payload)) selected.value.delete(payload); else selected.value.add(payload);
	} else if (name === 'selectAll') {
		selected.value = inputs.value.allSelected ? new Set() : new Set(available.value.map(file => file.id));
	} else if (name === 'download') {
		void download();
	}
}

async function download() {
	if (busy.value || closing || selectedCount.value === 0) return;
	const queue = available.value.filter(file => selected.value.has(file.id));
	busy.value = true;
	try {
		// Transfer one original at a time. Successful
		// files leave selection so retry never repeats completed work.
		for (const file of queue) {
			if (abort.signal.aborted) break;
			states.value[file.id] = 'pending';
			try {
				await downloadMedia(file, abort.signal);
				if (abort.signal.aborted) break;
				states.value[file.id] = 'sent';
				selected.value.delete(file.id);
			} catch {
				if (abort.signal.aborted) break;
				states.value[file.id] = 'failed';
			}
		}
	} finally {
		busy.value = false;
	}
}

onBeforeUnmount(() => abort.abort());
</script>
