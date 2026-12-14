<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<Transition
	:enterActiveClass="prefer.s.animation ? $style.transition_popup_enterActive : ''"
	:leaveActiveClass="prefer.s.animation ? $style.transition_popup_leaveActive : ''"
	:enterFromClass="prefer.s.animation ? $style.transition_popup_enterFrom : ''"
	:leaveToClass="prefer.s.animation ? $style.transition_popup_leaveTo : ''"
	appear @beforeEnter="onBeforeEnter" @enter="onEnter" @leave="onLeave" @afterLeave="emit('closed')"
>
	<div v-show="showing" ref="rootEl" :class="$style.root" :style="{ zIndex, top: top + 'px', left: left + 'px', transformOrigin: above ? 'center bottom' : 'center top' }" @mouseover="() => { emit('mouseover'); }" @mouseleave="() => { emit('mouseleave'); }">
		<MunIsland v-if="showing || blurIslandReady" :class="$style.blur" :load="loadBlur" :inputs="blurInputs" @ready="blurIslandReady = true" @error="reportBlurError"/>
		<div class="pbe-content mkup-shell">
			<MunIsland v-if="!cardFailed && (showing || cardReady)" class="mkup-native" :load="loadCard" :inputs="cardInputs" @ready="cardReady = true" @error="onCardError" @event="onCardEvent"/>
			<MkError v-if="cardFailed" class="mkup-feedback" @retry="retryCard"/>
			<MkError v-else-if="error" class="mkup-feedback" @retry="fetchUser()"/>
			<template v-else-if="user != null && cardReady">
				<MkA class="mkup-avatarLink" :to="userPage(user)">
					<MkAvatar class="mkup-avatar" :user="user" indicator/>
				</MkA>
				<div class="mkup-title">
					<MkA class="mkup-name" :to="userPage(user)"><MkUserName :user="user" :nowrap="false"/></MkA>
					<div class="mkup-username"><MkAcct :user="user"/></div>
				</div>
				<div v-if="user.description" class="mkup-descriptionContent">
					<Mfm class="mkup-mfm" :text="user.description" :author="user"/>
				</div>
				<div class="mkup-status">
					<MkA class="mkup-statusItem" :to="userPage(user, 'notes')">
						<div class="mkup-statusItemLabel">{{ i18n.ts.notes }}</div>
						<div>{{ number(user.notesCount) }}</div>
					</MkA>
					<MkA v-if="isFollowingVisibleForMe(user)" class="mkup-statusItem" :to="userPage(user, 'following')">
						<div class="mkup-statusItemLabel">{{ i18n.ts.following }}</div>
						<div>{{ number(user.followingCount) }}</div>
					</MkA>
					<MkA v-if="isFollowersVisibleForMe(user)" class="mkup-statusItem" :to="userPage(user, 'followers')">
						<div class="mkup-statusItemLabel">{{ i18n.ts.followers }}</div>
						<div>{{ number(user.followersCount) }}</div>
					</MkA>
				</div>
				<MkFollowButton v-if="$i && user.id != $i.id" v-model:user="user" class="mkup-follow" mini @followChange="onFollowChange"/>
			</template>
			<div v-else class="mkup-feedback">
				<MkLoading/>
			</div>
		</div>
	</div>
</Transition>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import * as Misskey from 'misskey-js';
import { userPage } from '@@/js/user.js';
import MunIsland from '@/components/MunIsland.vue';
import MkFollowButton from '@/components/MkFollowButton.vue';
import MkError from '@/components/global/MkError.vue';
import MkLoading from '@/components/global/MkLoading.vue';
import MkA from '@/components/global/MkA.vue';
import MkAvatar from '@/components/global/MkAvatar.vue';
import MkUserName from '@/components/global/MkUserName.vue';
import MkAcct from '@/components/global/MkAcct.vue';
import Mfm from '@/components/global/MkMfm.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { getUserMenu } from '@/utility/get-user-menu.js';
import number from '@/filters/number.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { $i } from '@/i.js';
import { isFollowingVisibleForMe, isFollowersVisibleForMe } from '@/utility/isFfVisibleForMe.js';
import { getStaticImageUrl } from '@/utility/media-proxy.js';
import { popFromOrigin } from '@/utility/sheet-origin.js';

const props = defineProps<{
	showing: boolean;
	q: string | Misskey.entities.UserDetailed;
	source: HTMLElement;
}>();

const emit = defineEmits<{
	(ev: 'closed'): void;
	(ev: 'mouseover'): void;
	(ev: 'mouseleave'): void;
}>();

const zIndex = os.claimZIndex('middle');
const user = ref<Misskey.entities.UserDetailed | null>(null);
const top = ref(0);
const left = ref(0);
const above = ref(false);
const rootEl = ref<HTMLElement | null>(null);
let sizeObserver: ResizeObserver | null = null;
const error = ref(false);
// The card mounts already showing; keep the blur at 0 for the first paint so it ramps in.
const blurReady = ref(false);
let blurFrame = 0;
const blurInputs = computed(() => Object.freeze({ amount: props.showing && prefer.s.animation && blurReady.value ? 1 : 0 }));
const loadBlur = () => import('@/hybrid/popup-blur.js').then(module => module.popupBlur);
const reportBlurError = (error: unknown) => { console.error('Popup blur island failed', error); };
// Keep an already-mounted island through the leave animation, but cancel a
// still-loading one as soon as the popup closes.
const blurIslandReady = ref(false);
const cardReady = ref(false);
const cardFailed = ref(false);
const loadCard = () => import('@/hybrid/user-popup-card.js').then(module => module.popupCard);
const cardInputs = computed(() => Object.freeze({
	loaded: user.value != null && !error.value,
	bannerUrl: user.value?.bannerUrl ? (prefer.s.disableShowingAnimatedImages ? getStaticImageUrl(user.value.bannerUrl) : user.value.bannerUrl) : null,
	followsYou: !!($i && user.value && $i.id !== user.value.id && user.value.isFollowed),
	followsYouText: i18n.ts.followsYou,
	hasDescription: !!user.value?.description,
	noDescriptionText: i18n.ts.noAccountDescription,
	menuText: i18n.ts.more,
}));

function onCardError(cause: unknown) {
	console.error('Popup card island failed', cause);
	cardReady.value = false;
	cardFailed.value = true;
}

function retryCard() { cardFailed.value = false; }

function onCardEvent(name: string, payload: unknown) {
	if (name === 'menu') showMenu(payload as PointerEvent);
}

function onBeforeEnter() {
	cancelAnimationFrame(blurFrame);
	blurReady.value = false;
}

// The card pops out of the avatar it was hovered from, as slide-overs do from their buttons.
function pop(element: Element, opening: boolean): Animation | null {
	if (!prefer.s.animation || !(element instanceof HTMLElement) || !props.source.isConnected) return null;
	return popFromOrigin(element, { el: props.source, rect: props.source.getBoundingClientRect() }, opening, false);
}

function onEnter(element: Element) {
	pop(element, true);
	// Reopening after display:none needs a painted zero-blur state as well.
	blurFrame = requestAnimationFrame(() => {
		blurFrame = requestAnimationFrame(() => { blurReady.value = true; });
	});
}

async function onLeave(element: Element, done: () => void) {
	cancelAnimationFrame(blurFrame);
	// v-show lets the card receive showing=false before Vue hides it. Wait for
	// the real CSS transitions (including the longer blur spring) to finish.
	await nextTick();
	pop(element, false);
	const targets = [element, ...element.querySelectorAll('[data-pb-amount], .pbe-content')];
	await Promise.allSettled(targets.flatMap(target => target.getAnimations().map(animation => animation.finished)));
	done();
}

function onFollowChange(next: Misskey.entities.UserDetailed) {
	if (user.value?.id === next.id) user.value = { ...user.value, ...next };
}

function showMenu(ev: PointerEvent) {
	if (user.value == null) return;
	const { menu, cleanup } = getUserMenu(user.value);
	os.popupMenu(menu, ev.currentTarget ?? ev.target).finally(cleanup);
}

let fetchGeneration = 0;

async function fetchUser() {
	const generation = ++fetchGeneration;
	if (typeof props.q === 'object') {
		user.value = props.q;
		error.value = false;
	} else {
		const query: Misskey.entities.UsersShowRequest = props.q.startsWith('@') ?
			Misskey.acct.parse(props.q.substring(1)) :
			{ userId: props.q };

		// @ts-expect-error payloadの引数側の型が正常に解決されない
		misskeyApi('users/show', query).then(res => {
			if (generation !== fetchGeneration || !props.showing) return;
			user.value = res;
			error.value = false;
		}, () => {
			if (generation !== fetchGeneration || !props.showing) return;
			error.value = true;
		});
	}
}

// A response from a previous opening must not update a later one, even when
// the popup was hidden and shown again before that response arrived.
watch(() => props.showing, showing => {
	if (!showing) fetchGeneration++;
	else if (user.value == null) void fetchUser();
}, { flush: 'sync' });

onMounted(() => {
	fetchUser();

	const rect = props.source.getBoundingClientRect();
	const margin = 8;
	const centred = rect.left + (props.source.offsetWidth / 2) - (300 / 2);
	left.value = Math.max(margin, Math.min(centred, window.innerWidth - 300 - margin)) + window.scrollX;

	// Open below the source, but flip above it when the card (whose height is
	// only known once the user has loaded) would run past the viewport bottom.
	const place = () => {
		const height = rootEl.value?.offsetHeight ?? 0;
		const spaceBelow = window.innerHeight - rect.bottom - margin;
		above.value = height > spaceBelow && rect.top - margin > spaceBelow;
		top.value = (above.value ? rect.top - height : rect.bottom) + window.scrollY;
	};
	place();
	if (rootEl.value != null) {
		sizeObserver = new ResizeObserver(place);
		sizeObserver.observe(rootEl.value);
	}
});

onUnmounted(() => {
	sizeObserver?.disconnect();
	fetchGeneration++;
	cancelAnimationFrame(blurFrame);
});
</script>

<style lang="scss" module>
.transition_popup_enterActive {

	:global(.pbe-content) {
		transition: opacity var(--MI-durFast) var(--MI-easeOut);
	}
}
.transition_popup_leaveActive {

	:global(.pbe-content) {
		transition: opacity var(--MI-durFast) var(--MI-easeOut);
	}
}
.transition_popup_enterFrom {

	:global(.pbe-content) {
		opacity: 0;
	}
}
.transition_popup_leaveTo {

	// Opacity on the ancestor creates a backdrop root: the blur can no longer
	// sample the page. Fade only the content, which is a sibling of the bands.
	:global(.pbe-content) {
		opacity: 0;
	}
}

.blur {
	position: absolute;
	inset: -28px;
	z-index: -1;
	pointer-events: none;
}

.root {
	isolation: isolate;
	position: absolute;
	width: 300px;
}

</style>

<style lang="scss">
.mkup-shell {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	grid-template-rows: auto auto auto auto;
	position: relative;
	overflow: clip;
	// No card: the progressive blur behind is the surface.
	border-radius: var(--MI-radius);
}

// The card owns its DOM; subgrid aligns independently-owned Vue widgets
// without putting any Vue children or teleport targets in the island.
.mkup-card {
	display: grid;
	grid-template-rows: subgrid;
	grid-column: 1;
	grid-row: 1 / 5;
	position: relative;
	pointer-events: none;
}

.mkup-feedback {
	grid-column: 1;
	grid-row: 1 / 5;
}

.mkup-native {
	display: contents;
}

.mkup-banner {
	grid-row: 1;
	pointer-events: auto;
	height: 78px;
	background-color: rgba(0, 0, 0, 0.1);
	background-size: cover;
	background-position: center;
}

.mkup-followed {
	position: absolute;
	top: 12px;
	left: 12px;
	padding: 4px 8px;
	color: #fff;
	background: rgba(0, 0, 0, 0.7);
	font-size: 0.7em;
	border-radius: 6px;
}

.mkup-avatarBack {
	width: 100px;
	position: absolute;
	top: 28px;
	left: 0;
	right: 0;
	margin: 0 auto;
}

.mkup-avatarLink {
	position: absolute;
	top: 38px;
	left: 0;
	right: 0;
	margin: 0 auto;
	z-index: 2;
	width: 58px;
	height: 58px;
}

.mkup-avatar {
	display: block;
	width: 100%;
	height: 100%;
}

.mkup-title {
	grid-column: 1;
	grid-row: 2;
	position: relative;
	z-index: 3;
	display: block;
	padding: 8px 26px 16px 26px;
	margin-top: 16px;
	text-align: center;
}

.mkup-name {
	display: inline-block;
	font-weight: bold;
	word-break: break-all;
}

.mkup-username {
	display: block;
	font-size: 0.8em;
	opacity: 0.7;
}

.mkup-description,
.mkup-descriptionContent {
	grid-column: 1;
	grid-row: 3;
	padding: 16px 26px;
	font-size: 0.8em;
	text-align: center;
	border-top: solid 1px transparent;
	border-bottom: solid 1px transparent;
}

.mkup-description {
	border-color: var(--MI_THEME-divider);
	pointer-events: auto;
}

// Mün owns the section and its separators; the MFM widget is a Vue-owned
// sibling in the same grid cell, not a child of the native renderer host.
.mkup-description-backdrop {
	pointer-events: none;
}

.mkup-mfm {
	display: -webkit-box;
	-webkit-line-clamp: 5;
	-webkit-box-orient: vertical;
	overflow: hidden;
}

.mkup-status {
	grid-column: 1;
	grid-row: 4;
	padding: 16px 26px 16px 26px;
}

.mkup-statusItem {
	display: inline-block;
	width: 33%;
	text-align: center;
}

.mkup-statusItemLabel {
	font-size: 0.7em;
	color: color(from var(--MI_THEME-fg) srgb r g b / 0.75);
}

.mkup-menu {
	pointer-events: auto;
	position: absolute;
	top: 8px;
	right: 44px;
	padding: 6px;
	background: var(--MI_THEME-panel);
	border-radius: 999px;
}

.mkup-follow {
	position: absolute !important;
	top: 8px;
	right: 8px;
}
</style>
