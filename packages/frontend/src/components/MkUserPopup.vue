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
	<div v-show="showing" :class="$style.root" :style="{ zIndex, top: top + 'px', left: left + 'px' }" @mouseover="() => { emit('mouseover'); }" @mouseleave="() => { emit('mouseleave'); }">
		<MunIsland :class="$style.blur" :load="loadBlur" :inputs="blurInputs" @error="reportBlurError"/>
		<div class="pbe-content mkup-card _popup _shadow">
			<MkError v-if="error" @retry="fetchUser()"/>
			<div v-else-if="user != null">
				<div class="mkup-banner" :style="user.bannerUrl ? { backgroundImage: `url(${prefer.s.disableShowingAnimatedImages ? getStaticImageUrl(user.bannerUrl) : user.bannerUrl})` } : ''">
					<span v-if="$i && $i.id != user.id && user.isFollowed" class="mkup-followed">{{ i18n.ts.followsYou }}</span>
				</div>
				<svg viewBox="0 0 128 128" class="mkup-avatarBack">
					<g transform="matrix(1.6,0,0,1.6,-38.4,-51.2)">
						<path d="M64,32C81.661,32 96,46.339 96,64C95.891,72.184 104,72 104,72C104,72 74.096,80 64,80C52.755,80 24,72 24,72C24,72 31.854,72.018 32,64C32,46.339 46.339,32 64,32Z" style="fill: var(--MI_THEME-popup);"/>
					</g>
				</svg>
				<MkA :to="userPage(user)">
					<MkAvatar class="mkup-avatar" :user="user" indicator/>
				</MkA>
				<div class="mkup-title">
					<MkA class="mkup-name" :to="userPage(user)"><MkUserName :user="user" :nowrap="false"/></MkA>
					<div class="mkup-username"><MkAcct :user="user"/></div>
				</div>
				<div class="mkup-description">
					<Mfm v-if="user.description" class="mkup-mfm" :text="user.description" :author="user"/>
					<div v-else style="opacity: 0.7;">{{ i18n.ts.noAccountDescription }}</div>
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
				<button class="_button mkup-menu" @click="showMenu"><i class="ti ti-dots"></i></button>
				<MkFollowButton v-if="$i && user.id != $i.id" v-model:user="user" class="mkup-follow" mini/>
			</div>
			<div v-else>
				<MkLoading/>
			</div>
		</div>
	</div>
</Transition>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import MunIsland from '@/components/MunIsland.vue';
import * as Misskey from 'misskey-js';
import MkFollowButton from '@/components/MkFollowButton.vue';
import MkError from '@/components/global/MkError.vue';
import MkLoading from '@/components/global/MkLoading.vue';
import MkA from '@/components/global/MkA.vue';
import MkAvatar from '@/components/global/MkAvatar.vue';
import MkUserName from '@/components/global/MkUserName.vue';
import MkAcct from '@/components/global/MkAcct.vue';
import Mfm from '@/components/global/MkMfm.js';
import { userPage } from '@@/js/user.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { getUserMenu } from '@/utility/get-user-menu.js';
import number from '@/filters/number.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { $i } from '@/i.js';
import { isFollowingVisibleForMe, isFollowersVisibleForMe } from '@/utility/isFfVisibleForMe.js';
import { getStaticImageUrl } from '@/utility/media-proxy.js';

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
const error = ref(false);
// The card mounts already showing; keep the blur at 0 for the first paint so it ramps in.
const blurReady = ref(false);
let blurFrame = 0;
const blurInputs = computed(() => Object.freeze({ amount: props.showing && prefer.s.animation && blurReady.value ? 1 : 0 }));
const loadBlur = () => import('@/hybrid/popup-blur.js').then(module => module.popupBlur);
const reportBlurError = (error: unknown) => { console.error('Popup blur island failed', error); };


function onBeforeEnter() {
	cancelAnimationFrame(blurFrame);
	blurReady.value = false;
}

function onEnter() {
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
	const targets = [element, ...element.querySelectorAll('[data-pb-amount], .pbe-content')];
	await Promise.allSettled(targets.flatMap(target => target.getAnimations().map(animation => animation.finished)));
	done();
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
	const x = ((rect.left + (props.source.offsetWidth / 2)) - (300 / 2)) + window.scrollX;
	const y = rect.top + props.source.offsetHeight + window.scrollY;

	top.value = y;
	left.value = x;
});

onUnmounted(() => {
	fetchGeneration++;
	cancelAnimationFrame(blurFrame);
});
</script>

<style lang="scss" module>
.transition_popup_enterActive {
	transition: transform var(--MI-motion-duration-surface-enter) var(--MI-motion-ease-emphasized) !important;

	:global(.pbe-content) {
		transition: opacity var(--MI-durFast) var(--MI-easeOut);
	}
}
.transition_popup_leaveActive {
	transition: transform var(--MI-motion-duration-feedback) var(--MI-motion-ease-exit) !important;

	:global(.pbe-content) {
		transition: opacity var(--MI-durFast) var(--MI-easeOut);
	}
}
.transition_popup_enterFrom {
	transform: translateY(6px) scale(0.88);

	:global(.pbe-content) {
		opacity: 0;
	}
}
.transition_popup_leaveTo {
	transform: translateY(2px) scale(0.96);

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
	transform-origin: center top;
}

</style>

<style lang="scss">
.mkup-card {
	position: relative;
	overflow: clip;
	box-shadow: 0 2px 6px rgb(0 0 0 / 0.06), 0 8px 24px rgb(0 0 0 / 0.12);
}

.mkup-banner {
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

.mkup-avatar {
	display: block;
	position: absolute;
	top: 38px;
	left: 0;
	right: 0;
	margin: 0 auto;
	z-index: 2;
	width: 58px;
	height: 58px;
}

.mkup-title {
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

.mkup-description {
	padding: 16px 26px;
	font-size: 0.8em;
	text-align: center;
	border-top: solid 1px var(--MI_THEME-divider);
	border-bottom: solid 1px var(--MI_THEME-divider);
}

.mkup-mfm {
	display: -webkit-box;
	-webkit-line-clamp: 5;
	-webkit-box-orient: vertical;
	overflow: hidden;
}

.mkup-status {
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
