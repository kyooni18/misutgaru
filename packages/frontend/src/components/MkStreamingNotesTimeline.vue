<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<component :is="prefer.s.enablePullToRefresh ? MkPullToRefresh : 'div'" :refresher="() => reloadTimeline()">
	<MkLoading v-if="paginator.fetching.value"/>

	<MkError v-else-if="paginator.error.value" @retry="paginator.init()"/>

	<div v-else-if="paginator.items.value.length === 0" key="_empty_">
		<slot name="empty"><MkResult type="empty" :text="i18n.ts.noNotes"/></slot>
	</div>

	<template v-else>
		<!-- Each note's state lives here; the island renders every note natively. -->
		<MkNoteState v-for="note in paginator.items.value" :key="note.id" :note="note" :register="register"/>
		<MunIsland ref="island" :class="$style.list" :load="loadTimeline" :inputs="inputs" :services="services" @error="onIslandError"/>
	</template>
</component>
</template>

<script lang="ts" setup>
import { computed, watch, onUnmounted, provide, useTemplateRef, onMounted, shallowReactive, shallowRef, markRaw } from 'vue';
import * as Misskey from 'misskey-js';
import { useInterval } from '@@/js/use-interval.js';
import { useDocumentVisibility } from '@@/js/use-document-visibility.js';
import { getScrollContainer, scrollToTop } from '@@/js/scroll.js';
import type { BasicTimelineType } from '@/timelines.js';
import type { SoundStore } from '@/preferences/def.js';
import type { IPaginator, MisskeyEntity } from '@/utility/paginator.js';
import MkPullToRefresh from '@/components/MkPullToRefresh.vue';
import { useStream } from '@/stream.js';
import * as sound from '@/utility/sound.js';
import { $i } from '@/i.js';
import { instance } from '@/instance.js';
import { prefer } from '@/preferences.js';
import { store } from '@/store.js';
import MkNoteState from '@/components/MkNoteState.vue';
import MunIsland from '@/components/MunIsland.vue';
import type { NoteEntry, TimelineAd, TimelineInputs, TimelineRow, TimelineServices } from '@/hybrid/timeline.js';
import { releaseTide } from '@/utility/tide-line.js';
import { url as localUrl, host } from '@@/js/config.js';
import { chooseAd } from '@/utility/choose-ad.js';
import type { Ad } from '@/utility/choose-ad.js';
import { useRouter } from '@/router.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { DI } from '@/di.js';
import { useGlobalEvent } from '@/events.js';
import { isSeparatorNeeded, getSeparatorInfo } from '@/utility/timeline-date-separate.js';
import { Paginator } from '@/utility/paginator.js';

const props = withDefaults(defineProps<{
	src: BasicTimelineType | 'mentions' | 'directs' | 'list' | 'antenna' | 'channel' | 'role';
	list?: string;
	antenna?: string;
	channel?: string;
	role?: string;
	sound?: boolean;
	customSound?: SoundStore | null;
	withRenotes?: boolean;
	withReplies?: boolean;
	withSensitive?: boolean;
	onlyFiles?: boolean;
}>(), {
	withRenotes: true,
	withReplies: false,
	withSensitive: true,
	onlyFiles: false,
	sound: false,
	customSound: null,
});

provide('inTimeline', true);
provide('tl_withSensitive', computed(() => props.withSensitive));
provide(DI.inChannel, computed(() => props.src === 'channel' ? props.channel ?? null : null));

let paginator: IPaginator<Misskey.entities.Note>;

if (props.src === 'antenna') {
	paginator = markRaw(new Paginator('antennas/notes', {
		computedParams: computed(() => ({
			antennaId: props.antenna!,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'home') {
	paginator = markRaw(new Paginator('notes/timeline', {
		computedParams: computed(() => ({
			withRenotes: props.withRenotes,
			withFiles: props.onlyFiles ? true : undefined,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'local') {
	paginator = markRaw(new Paginator('notes/local-timeline', {
		computedParams: computed(() => ({
			withRenotes: props.withRenotes,
			withReplies: props.withReplies,
			withFiles: props.onlyFiles ? true : undefined,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'social') {
	paginator = markRaw(new Paginator('notes/hybrid-timeline', {
		computedParams: computed(() => ({
			withRenotes: props.withRenotes,
			withReplies: props.withReplies,
			withFiles: props.onlyFiles ? true : undefined,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'global') {
	paginator = markRaw(new Paginator('notes/global-timeline', {
		computedParams: computed(() => ({
			withRenotes: props.withRenotes,
			withFiles: props.onlyFiles ? true : undefined,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'mentions') {
	paginator = markRaw(new Paginator('notes/mentions', {
		useShallowRef: true,
	}));
} else if (props.src === 'directs') {
	paginator = markRaw(new Paginator('notes/mentions', {
		params: {
			visibility: 'specified',
		},
		useShallowRef: true,
	}));
} else if (props.src === 'list') {
	paginator = markRaw(new Paginator('notes/user-list-timeline', {
		computedParams: computed(() => ({
			withRenotes: props.withRenotes,
			withFiles: props.onlyFiles ? true : undefined,
			listId: props.list!,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'channel') {
	paginator = markRaw(new Paginator('channels/timeline', {
		computedParams: computed(() => ({
			channelId: props.channel!,
		})),
		useShallowRef: true,
	}));
} else if (props.src === 'role') {
	paginator = markRaw(new Paginator('roles/notes', {
		computedParams: computed(() => ({
			roleId: props.role!,
		})),
		useShallowRef: true,
	}));
} else {
	throw new Error('Unrecognized timeline type: ' + props.src);
}

onMounted(() => {
	paginator.init();

	if (paginator.computedParams) {
		watch(paginator.computedParams, () => {
			paginator.reload();
		}, { immediate: false, deep: true });
	}
});

function isTop() {
	if (scrollContainer == null) return true;
	if (rootEl.value == null) return true;
	const scrollTop = scrollContainer.scrollTop;
	const tlTop = rootEl.value.offsetTop - scrollContainer.offsetTop;
	return scrollTop <= tlTop;
}

let scrollContainer: HTMLElement | null = null;

function onScrollContainerScroll() {
	if (isTop()) {
		releaseHeld();
	}
}

// The tide line: the newest note that was shown before the reader last pulled
// in held notes. Everything above it arrived while they were reading further
// down. Session-only, so "seen" means "was in the list", not "was looked at".
const tideMark = shallowRef<string | null>(null);

function releaseHeld() {
	tideMark.value = releaseTide(tideMark.value, paginator.queuedAheadItemsCount.value, paginator.items.value[0]?.id);
	paginator.releaseQueue();
}

const island = useTemplateRef<{ $el: HTMLElement }>('island');
const rootEl = computed<HTMLElement | null>(() => island.value?.$el ?? null);
watch(rootEl, (el) => {
	if (el && scrollContainer == null) {
		scrollContainer = getScrollContainer(el);
		if (scrollContainer == null) return;
		scrollContainer.addEventListener('scroll', onScrollContainerScroll, { passive: true }); // ほんとはscrollendにしたいけどiosが非対応
	}
}, { immediate: true });

onUnmounted(() => {
	if (scrollContainer) {
		scrollContainer.removeEventListener('scroll', onScrollContainerScroll);
	}
});

const visibility = useDocumentVisibility();
let isPausingUpdate = false;

watch(visibility, () => {
	if (visibility.value === 'hidden') {
		isPausingUpdate = true;
	} else { // 'visible'
		isPausingUpdate = false;
		if (isTop()) {
			releaseQueue();
		}
	}
});

let adInsertionCounter = 0;

const MIN_POLLING_INTERVAL = 1000 * 10;
const POLLING_INTERVAL =
	prefer.s.pollingInterval === 1 ? MIN_POLLING_INTERVAL * 1.5 * 1.5 :
	prefer.s.pollingInterval === 2 ? MIN_POLLING_INTERVAL * 1.5 :
	prefer.s.pollingInterval === 3 ? MIN_POLLING_INTERVAL :
	MIN_POLLING_INTERVAL;

if (!store.s.realtimeMode) {
	// TODO: 先頭のノートの作成日時が1日以上前であれば流速が遅いTLと見做してインターバルを通常より延ばす
	useInterval(async () => {
		paginator.fetchNewer({
			toQueue: !isTop() || isPausingUpdate,
		});
	}, POLLING_INTERVAL, {
		immediate: false,
		afterMounted: true,
	});

	useGlobalEvent('notePosted', (note) => {
		paginator.fetchNewer({
			toQueue: !isTop() || isPausingUpdate,
		});
	});
}

useGlobalEvent('noteDeleted', (noteId) => {
	paginator.removeItem(noteId);
});

useGlobalEvent('noteRemovedFromAntenna', (antennaId, noteId) => {
	if (props.src === 'antenna' && props.antenna === antennaId) {
		paginator.removeItem(noteId);
	}
});

function releaseQueue() {
	releaseHeld();
	scrollToTop(rootEl.value!);
}

function prepend(note: Misskey.entities.Note & MisskeyEntity) {
	adInsertionCounter++;

	if (instance.notesPerOneAd > 0 && adInsertionCounter % instance.notesPerOneAd === 0) {
		note._shouldInsertAd_ = true;
	}

	if (isTop() && !isPausingUpdate) {
		paginator.prepend(note);
	} else {
		paginator.enqueue(note);
	}

	if (props.sound) {
		if (props.customSound) {
			sound.playMisskeySfxFile(props.customSound);
		} else {
			sound.playMisskeySfx($i && (note.userId === $i.id) ? 'noteMy' : 'note');
		}
	}
}

const stream = store.s.realtimeMode ? useStream() : null;

const connections = {
	antenna: null as Misskey.IChannelConnection<Misskey.Channels['antenna']> | null,
	homeTimeline: null as Misskey.IChannelConnection<Misskey.Channels['homeTimeline']> | null,
	localTimeline: null as Misskey.IChannelConnection<Misskey.Channels['localTimeline']> | null,
	hybridTimeline: null as Misskey.IChannelConnection<Misskey.Channels['hybridTimeline']> | null,
	globalTimeline: null as Misskey.IChannelConnection<Misskey.Channels['globalTimeline']> | null,
	main: null as Misskey.IChannelConnection<Misskey.Channels['main']> | null,
	userList: null as Misskey.IChannelConnection<Misskey.Channels['userList']> | null,
	channel: null as Misskey.IChannelConnection<Misskey.Channels['channel']> | null,
	roleTimeline: null as Misskey.IChannelConnection<Misskey.Channels['roleTimeline']> | null,
};

function connectChannel() {
	if (stream == null) return;
	if (props.src === 'antenna') {
		if (props.antenna == null) return;
		connections.antenna = stream.useChannel('antenna', {
			antennaId: props.antenna,
		});
		connections.antenna.on('note', prepend);
	} else if (props.src === 'home') {
		connections.homeTimeline = stream.useChannel('homeTimeline', {
			withRenotes: props.withRenotes,
			withFiles: props.onlyFiles ? true : undefined,
		});
		connections.main = stream.useChannel('main');
		connections.homeTimeline.on('note', prepend);
	} else if (props.src === 'local') {
		connections.localTimeline = stream.useChannel('localTimeline', {
			withRenotes: props.withRenotes,
			withReplies: props.withReplies,
			withFiles: props.onlyFiles ? true : undefined,
		});
		connections.localTimeline.on('note', prepend);
	} else if (props.src === 'social') {
		connections.hybridTimeline = stream.useChannel('hybridTimeline', {
			withRenotes: props.withRenotes,
			withReplies: props.withReplies,
			withFiles: props.onlyFiles ? true : undefined,
		});
		connections.hybridTimeline.on('note', prepend);
	} else if (props.src === 'global') {
		connections.globalTimeline = stream.useChannel('globalTimeline', {
			withRenotes: props.withRenotes,
			withFiles: props.onlyFiles ? true : undefined,
		});
		connections.globalTimeline.on('note', prepend);
	} else if (props.src === 'mentions') {
		connections.main = stream.useChannel('main');
		connections.main.on('mention', prepend);
	} else if (props.src === 'directs') {
		connections.main = stream.useChannel('main');
		connections.main.on('mention', note => {
			if (note.visibility === 'specified') {
				prepend(note);
			}
		});
	} else if (props.src === 'list') {
		if (props.list == null) return;
		connections.userList = stream.useChannel('userList', {
			withRenotes: props.withRenotes,
			withFiles: props.onlyFiles ? true : undefined,
			listId: props.list,
		});
		connections.userList.on('note', prepend);
	} else if (props.src === 'channel') {
		if (props.channel == null) return;
		connections.channel = stream.useChannel('channel', {
			channelId: props.channel,
		});
		connections.channel.on('note', prepend);
	} else if (props.src === 'role') {
		if (props.role == null) return;
		connections.roleTimeline = stream.useChannel('roleTimeline', {
			roleId: props.role,
		});
		connections.roleTimeline.on('note', prepend);
	}
}

function disconnectChannel() {
	for (const key in connections) {
		const conn = connections[key as keyof typeof connections];
		if (conn != null) {
			conn.dispose();
			connections[key as keyof typeof connections] = null;
		}
	}
}

if (store.s.realtimeMode) {
	connectChannel();
}

watch(() => [props.list, props.antenna, props.channel, props.role, props.withRenotes], () => {
	if (store.s.realtimeMode) {
		disconnectChannel();
		connectChannel();
	}
});
watch(() => props.withSensitive, reloadTimeline);

onUnmounted(() => {
	disconnectChannel();
});

function reloadTimeline() {
	return new Promise<void>((res) => {
		adInsertionCounter = 0;
		tideMark.value = null;

		paginator.reload().then(() => {
			res();
		});
	});
}

// Native list. Note entries register from MkNoteState; the snapshot is rebuilt
// when the page of notes, the queue or a registration changes.
// A null entry is a note hidden by a hard mute or a plugin: like the former
// empty MkNote, its row keeps the day separator and ad.
const entries = shallowReactive(new Map<string, NoteEntry | null>());

function register(id: string, entry: NoteEntry | null | undefined) {
	if (entry === undefined) entries.delete(id);
	else entries.set(id, entry);
}

const shouldHideAds = !prefer.s.forceShowAds && $i != null && $i.policies.canHideAds;
const toTimelineAd = (ad: Ad | null): TimelineAd | null => ad && Object.freeze({
	id: ad.id, url: ad.url, imageUrl: ad.imageUrl, place: ad.place, ratio: ad.ratio, self: ad.url.startsWith(localUrl),
});
// One ad per row for the row's lifetime, as each MkAd chose once.
const rowAds = new Map<string, TimelineAd | null>();

function adFor(id: string) {
	if (shouldHideAds) return null;
	if (!rowAds.has(id)) rowAds.set(id, toTimelineAd(chooseAd(['horizontal', 'horizontal-big'])));
	return rowAds.get(id)!;
}

const rows = computed<readonly TimelineRow[]>(() => {
	const items = paginator.items.value;
	const result: TimelineRow[] = [];
	for (let i = 0; i < items.length; i++) {
		const note = items[i];
		const entry = entries.get(note.id);
		if (entry === undefined) continue;
		const info = i > 0 && isSeparatorNeeded(items[i - 1].createdAt, note.createdAt) ? getSeparatorInfo(items[i - 1].createdAt, note.createdAt) : null;
		result.push(Object.freeze({
			id: note.id,
			entry,
			separator: info ? Object.freeze({ prev: info.prevText, next: info.nextText }) : null,
			ad: note._shouldInsertAd_ ? adFor(note.id) : null,
			mark: i > 0 && note.id === tideMark.value ? Object.freeze({ newer: i, label: i18n.tsx._reading.tideLine({ n: i }) }) : null,
		}));
	}
	return Object.freeze(result);
});

// TransitionGroup's move class: rows that shift when notes enter or leave
// glide to their new place. Positions are read before the island updates and
// compared once its DOM has changed.
const rowTops = new Map<string, number>();
watch(rows, () => {
	rowTops.clear();
	const host = rootEl.value;
	if (host == null || !prefer.s.animation) return;
	for (const el of host.querySelectorAll<HTMLElement>('[data-scroll-anchor]')) {
		rowTops.set(el.dataset.scrollAnchor!, el.getBoundingClientRect().top);
	}
}, { flush: 'sync' });
const moveObserver = new MutationObserver(() => {
	if (rowTops.size === 0 || rootEl.value == null) return;
	for (const el of rootEl.value.querySelectorAll<HTMLElement>('[data-scroll-anchor]')) {
		const before = rowTops.get(el.dataset.scrollAnchor!);
		if (before == null) {
			// Skip Note Rendering: keep an entering note painted while it slides in.
			const note = el.querySelector<HTMLElement>('[data-timeline-note]');
			if (note && prefer.s.skipNoteRender) {
				const previous = note.style.contentVisibility;
				note.style.contentVisibility = 'visible';
				window.setTimeout(() => { note.style.contentVisibility = previous; }, 700);
			}
			continue;
		}
		const delta = before - el.getBoundingClientRect().top;
		if (Math.abs(delta) < 0.5) continue;
		el.animate([{ transform: `translateY(${delta}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
	}
	rowTops.clear();
});
watch(rootEl, el => {
	moveObserver.disconnect();
	if (el) moveObserver.observe(el, { childList: true, subtree: true });
}, { immediate: true });
onUnmounted(() => moveObserver.disconnect());

const inputs = computed<TimelineInputs>(() => Object.freeze({
	rows: rows.value,
	queued: paginator.queuedAheadItemsCount.value,
	blur: prefer.s.useBlurEffect,
	canFetchOlder: paginator.canFetchOlder.value,
	fetchingOlder: paginator.fetchingOlder.value,
	animation: prefer.s.animation,
	ended: !paginator.canFetchOlder.value && paginator.items.value.length > 0,
	olderFailed: paginator.olderError.value,
}));

const router = useRouter();
let loadMoreObserver: IntersectionObserver | null = null;
const services: TimelineServices = {
	i18n: { ts: { newNote: i18n.ts.newNote, loadMore: i18n.ts.loadMore, noMoreHistory: i18n.ts.noMoreHistory, newNotesWaiting: i18n.ts._reading.newNotesWaiting, retry: i18n.ts.retry, olderNotLoaded: i18n.ts._reading.olderNotLoaded, retryOlder: i18n.ts._reading.retryOlder, _ad: { back: i18n.ts._ad.back, reduceFrequencyOfThisAd: i18n.ts._ad.reduceFrequencyOfThisAd } } },
	host,
	releaseQueue,
	fetchOlder: () => { paginator.fetchOlder(); },
	loadMoreRef: el => {
		loadMoreObserver?.disconnect();
		loadMoreObserver = null;
		if (el == null || !prefer.s.enableInfiniteScroll) return;
		loadMoreObserver = new IntersectionObserver(observed => {
			if (observed.some(e => e.isIntersecting) && !paginator.fetchingOlder.value) paginator.fetchOlder();
		});
		loadMoreObserver.observe(el);
	},
	reduceAd: ad => {
		if (!store.s.mutedAds.includes(ad.id)) {
			store.push('mutedAds', ad.id);
			os.success();
		}
		return toTimelineAd(chooseAd(['horizontal', 'horizontal-big']));
	},
	adLink: ad => ad.self ? {
		href: ad.url,
		onClick: (ev: MouseEvent) => {
			if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
			ev.preventDefault();
			router.pushByPath(ad.url.substring(localUrl.length), null);
		},
	} : { href: ad.url, rel: 'nofollow noopener', target: '_blank' },
	ripple: ev => {
		const target = ev.currentTarget as HTMLElement;
		const layer = target.querySelector<HTMLElement>('[data-ripples]');
		if (layer == null) return;
		const rect = target.getBoundingClientRect();
		const x = ev.clientX - rect.left;
		const y = ev.clientY - rect.top;
		const scale = Math.max(...[[0, 0], [target.clientWidth, 0], [0, target.clientHeight], [target.clientWidth, target.clientHeight]].map(([px, py]) => Math.hypot(px - x, py - y))) * 2;
		const ripple = window.document.createElement('div');
		Object.assign(ripple.style, {
			position: 'absolute', width: '2px', height: '2px', borderRadius: '100%', background: 'rgba(0, 0, 0, 0.1)', opacity: '1', transform: 'scale(1)',
			transition: 'transform var(--MI-motion-duration-layout, 240ms) var(--MI-easeOut), opacity var(--MI-motion-duration-layout, 240ms) var(--MI-easeOut)',
			top: `${y - 1}px`, left: `${x - 1}px`,
		});
		layer.appendChild(ripple);
		window.setTimeout(() => { ripple.style.transform = `scale(${scale / 2})`; }, 1);
		window.setTimeout(() => { ripple.style.transition = 'all 1s ease'; ripple.style.opacity = '0'; }, 1000);
		window.setTimeout(() => { ripple.remove(); }, 2000);
	},
};
onUnmounted(() => loadMoreObserver?.disconnect());

const loadTimeline = () => import('@/hybrid/timeline.js').then(module => module.timeline);

function onIslandError(error: unknown) {
	console.error('Native timeline failed', error);
}

defineExpose({
	reloadTimeline,
});
</script>

<style lang="scss" module>
// The notes are Mün-rendered; only what inline styles cannot express remains:
// the focused note's ring and pausing CSS animations of offscreen notes.
.list :global([data-timeline-note]) {
	&:focus-visible {
		outline: none;

		&::after {
			content: "";
			pointer-events: none;
			display: block;
			position: absolute;
			z-index: 10;
			inset: 0;
			margin: auto;
			width: calc(100% - 8px);
			height: calc(100% - 8px);
			border: dashed 2px var(--MI_THEME-focus);
			border-radius: var(--MI-radius);
			box-sizing: border-box;
		}
	}

	&[data-paused],
	&[data-paused] * {
		animation-play-state: paused !important;
	}
}
</style>
