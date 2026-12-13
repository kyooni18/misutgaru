<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<!-- Drawers own an edge ProgressiveBlur; their click-away backdrops must not blur the whole page again. -->
<Transition
	:enterActiveClass="prefer.s.animation ? $style.transition_menuDrawerBg_enterActive : ''"
	:leaveActiveClass="prefer.s.animation ? $style.transition_menuDrawerBg_leaveActive : ''"
	:enterFromClass="prefer.s.animation ? $style.transition_menuDrawerBg_enterFrom : ''"
	:leaveToClass="prefer.s.animation ? $style.transition_menuDrawerBg_leaveTo : ''"
>
	<div
		v-if="drawerMenuShowing"
		:class="[$style.menuDrawerBg, { [$style.blurFloor]: prefer.s.useProgressiveBlurForModal }]"
		class="_modalBg"
		@click="drawerMenuShowing = false"
		@touchstart.passive="drawerMenuShowing = false"
	>
		<MunIsland v-if="prefer.s.useBlurEffect" :class="$style.drawerBlur" :load="loadSidebarBlur" :inputs="drawerBlurInputs" aria-hidden="true"/>
	</div>
</Transition>

<Transition
	:enterActiveClass="prefer.s.animation ? $style.transition_menuDrawer_enterActive : ''"
	:leaveActiveClass="prefer.s.animation ? $style.transition_menuDrawer_leaveActive : ''"
	:enterFromClass="prefer.s.animation ? $style.transition_menuDrawer_enterFrom : ''"
	:leaveToClass="prefer.s.animation ? $style.transition_menuDrawer_leaveTo : ''"
>
	<div v-if="drawerMenuShowing" ref="drawer" :class="$style.menuDrawer" role="dialog" aria-modal="true" :aria-label="i18n.ts.navbar" tabindex="-1" @keydown.tab="cycleFocus" @keydown.esc.stop="drawerMenuShowing = false">
		<XSidebar style="height: 100%;" :asDrawer="true" @navigate="drawerMenuShowing = false" @widgets="drawerMenuShowing = false; widgetsShowing = true"/>
	</div>
</Transition>

<Transition
	:enterActiveClass="prefer.s.animation ? $style.transition_widgetsDrawerBg_enterActive : ''"
	:leaveActiveClass="prefer.s.animation ? $style.transition_widgetsDrawerBg_leaveActive : ''"
	:enterFromClass="prefer.s.animation ? $style.transition_widgetsDrawerBg_enterFrom : ''"
	:leaveToClass="prefer.s.animation ? $style.transition_widgetsDrawerBg_leaveTo : ''"
>
	<div
		v-if="widgetsShowing"
		:class="[$style.widgetsDrawerBg, { [$style.blurFloor]: prefer.s.useProgressiveBlurForModal }]"
		class="_modalBg"
		@click="widgetsShowing = false"
		@touchstart.passive="widgetsShowing = false"
	>
	</div>
</Transition>

<Transition
	:enterActiveClass="prefer.s.animation ? $style.transition_widgetsDrawer_enterActive : ''"
	:leaveActiveClass="prefer.s.animation ? $style.transition_widgetsDrawer_leaveActive : ''"
	:enterFromClass="prefer.s.animation ? $style.transition_widgetsDrawer_enterFrom : ''"
	:leaveToClass="prefer.s.animation ? $style.transition_widgetsDrawer_leaveTo : ''"
>
	<div v-if="widgetsShowing" ref="widgetsDrawer" :class="$style.widgetsDrawer" tabindex="-1" role="dialog" aria-modal="true" :aria-label="i18n.ts.widgets" @keydown.tab="cycleFocus" @keydown.esc.stop="widgetsShowing = false">
		<MkProgressiveBlur/>
		<div :class="$style.widgetsDrawerBody">
			<button class="_button" :class="$style.widgetsCloseButton" :aria-label="i18n.ts.close" @click="widgetsShowing = false"><i class="ti ti-x"></i></button>
			<XActivity v-if="useActivity" :class="$style.activity" @navigate="widgetsShowing = false"/>
			<XWidgets v-else/>
		</div>
	</div>
</Transition>

<component
	:is="popup.component"
	v-for="popup in popups"
	:key="popup.id"
	v-bind="popup.props"
	v-on="popup.events"
/>

<component
	:is="prefer.s.animation ? TransitionGroup : 'div'"
	tag="div"
	:class="[$style.notifications, {
		[$style.notificationsPosition_leftTop]: prefer.s.notificationPosition === 'leftTop',
		[$style.notificationsPosition_leftBottom]: prefer.s.notificationPosition === 'leftBottom',
		[$style.notificationsPosition_rightTop]: prefer.s.notificationPosition === 'rightTop',
		[$style.notificationsPosition_rightBottom]: prefer.s.notificationPosition === 'rightBottom',
		[$style.notificationsStackAxis_vertical]: prefer.s.notificationStackAxis === 'vertical',
		[$style.notificationsStackAxis_horizontal]: prefer.s.notificationStackAxis === 'horizontal',
	}]"
	:moveClass="$style.transition_notification_move"
	:enterActiveClass="$style.transition_notification_enterActive"
	:leaveActiveClass="$style.transition_notification_leaveActive"
	:enterFromClass="$style.transition_notification_enterFrom"
	:leaveToClass="$style.transition_notification_leaveTo"
>
	<div v-for="notification in notifications" :key="notification.id" :class="$style.notification">
		<XNotification :notification="notification"/>
	</div>
</component>

<XStreamIndicator/>

<div v-if="pendingApiRequestsCount > 0" id="wait"></div>

<div v-if="dev" id="devTicker"><span style="animation: dev-ticker-blink 2s infinite;">DEV BUILD</span></div>

<div v-if="$i && $i.isBot" id="botWarn"><span style="animation: dev-ticker-blink 2s infinite;">{{ i18n.ts.loggedInAsBot }}</span></div>

<div v-if="isSafeMode" id="safemodeWarn">
	<span style="animation: dev-ticker-blink 2s infinite;">{{ i18n.ts.safeModeEnabled }}</span>&nbsp;
	<button class="_textButton" style="pointer-events: all;" @click="exitSafeMode">{{ i18n.ts.turnItOff }}</button>
</div>
</template>

<script lang="ts" setup>
import { defineAsyncComponent, ref, TransitionGroup, useTemplateRef, watch } from 'vue';
import * as Misskey from 'misskey-js';
import { swInject } from './sw-inject.js';
import XNotification from './notification.vue';
import { isSafeMode } from '@@/js/config.js';
import { popups } from '@/os.js';
import { unisonReload } from '@/utility/unison-reload.js';
import { miLocalStorage } from '@/local-storage.js';
import { pendingApiRequestsCount } from '@/utility/misskey-api.js';
import * as sound from '@/utility/sound.js';
import { $i } from '@/i.js';
import { useStream } from '@/stream.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { globalEvents } from '@/events.js';
import { store } from '@/store.js';
import XSidebar from '@/ui/_common_/sidebar.vue';
import MunIsland from '@/components/MunIsland.vue';
// The outside of the sidebar drawer is blurred by the sidebar's own Mün blur.
const loadSidebarBlur = () => import('@/hybrid/sidebar.js').then(m => m.sidebarBlur);
const drawerBlurInputs = Object.freeze({ kind: 'backdrop' as const });
import MkProgressiveBlur from '@/components/MkProgressiveBlur.vue';
import { installLayerTokens } from '@/ui/_common_/layers.js';

// Every host (universal, deck, zen, visitor, minimum) mounts this component once.
installLayerTokens();

const XStreamIndicator = defineAsyncComponent(() => import('./stream-indicator.vue'));
const XActivity = defineAsyncComponent(() => import('./activity.vue'));
const XWidgets = defineAsyncComponent(() => import('./widgets.vue'));

const drawerMenuShowing = defineModel<boolean>('drawerMenuShowing');
const widgetsShowing = defineModel<boolean>('widgetsShowing');

defineProps<{ useActivity?: boolean }>();

// Keep the click-away backdrop interactive while cycling focus within this drawer.
function cycleFocus(event: KeyboardEvent) {
	if (event.defaultPrevented || !(event.currentTarget instanceof HTMLElement)) return;
	const panel = event.currentTarget;
	const stops = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'))
		.filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.getClientRects().length > 0);
	const start = stops[0];
	const end = stops.at(-1);
	if (!start || event.target === panel || event.target === (event.shiftKey ? start : end)) {
		event.preventDefault();
		(event.shiftKey ? end : start)?.focus();
	}
}

const drawer = useTemplateRef('drawer');
const widgetsDrawer = useTemplateRef('widgetsDrawer');
watch([drawer, widgetsDrawer], ([menu, widgets], _, cleanup) => {
	const panel = widgets ?? menu;
	if (!panel) return;
	const trigger = window.document.activeElement;
	panel.focus({ preventScroll: true });
	cleanup(() => {
		if (trigger instanceof HTMLElement && (panel.contains(window.document.activeElement) || window.document.activeElement === window.document.body)) {
			trigger.focus({ preventScroll: true });
		}
	});
}, { flush: 'post' });

const dev = _DEV_;

const notifications = ref<Misskey.entities.Notification[]>([]);

function onNotification(notification: Misskey.entities.Notification, isClient = false) {
	if (window.document.visibilityState === 'visible') {
		if (!isClient && notification.type !== 'test') {
			// サーバーサイドのテスト通知の際は自動で既読をつけない（テストできないので）
			if (store.s.realtimeMode) {
				useStream().send('readNotification');
			}
		}

		notifications.value.unshift(notification);
		window.setTimeout(() => {
			if (notifications.value.length > 3) notifications.value.pop();
		}, 500);

		window.setTimeout(() => {
			notifications.value = notifications.value.filter(x => x.id !== notification.id);
		}, 6000);
	}

	sound.playMisskeySfx('notification');
}

function exitSafeMode() {
	miLocalStorage.removeItem('isSafeMode');
	const url = new URL(window.location.href);
	url.searchParams.delete('safemode');
	unisonReload(url.toString());
}

if ($i) {
	if (store.s.realtimeMode) {
		const connection = useStream().useChannel('main');
		connection.on('notification', onNotification);
	}
	globalEvents.on('clientNotification', notification => onNotification(notification, true));

	if ('serviceWorker' in navigator) {
		swInject();
	}
}
</script>

<style lang="scss" module>
.transition_menuDrawerBg_enterActive,
.transition_widgetsDrawerBg_enterActive {
	transition: opacity 260ms ease-out, --MI-fade 260ms ease-out;
}
.transition_menuDrawerBg_leaveActive,
.transition_widgetsDrawerBg_leaveActive {
	transition: opacity 180ms ease-in, --MI-fade 180ms ease-in;
}
// A blurred floor fades by blur strength: opacity would cut the blur off from the page.
.transition_menuDrawerBg_enterFrom,
.transition_menuDrawerBg_leaveTo,
.transition_widgetsDrawerBg_enterFrom,
.transition_widgetsDrawerBg_leaveTo {
	--MI-fade: 0;

	&:not(.blurFloor) {
		opacity: 0;
	}
}

.blurFloor {
	background: transparent;
}

.transition_menuDrawer_enterActive,
.transition_widgetsDrawer_enterActive {
	transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.transition_menuDrawer_leaveActive,
.transition_widgetsDrawer_leaveActive {
	transition: transform 180ms cubic-bezier(0.4, 0, 1, 1);
	pointer-events: none;
}
.transition_menuDrawer_enterFrom,
.transition_menuDrawer_leaveTo,
.transition_widgetsDrawer_enterFrom,
.transition_widgetsDrawer_leaveTo {
	// Use the panel width: the widgets drawer is wider than the navigation drawer.
	transform: translateX(-100%);
}

@media (prefers-reduced-motion: reduce) {
	.transition_menuDrawerBg_enterActive,
	.transition_menuDrawerBg_leaveActive,
	.transition_widgetsDrawerBg_enterActive,
	.transition_widgetsDrawerBg_leaveActive,
	.transition_menuDrawer_enterActive,
	.transition_menuDrawer_leaveActive,
	.transition_widgetsDrawer_enterActive,
	.transition_widgetsDrawer_leaveActive {
		transition: none;
	}
}

.transition_notification_move,
.transition_notification_enterActive,
.transition_notification_leaveActive {
	transition: opacity 0.3s, transform 0.3s !important;
}
.transition_notification_enterFrom {
	opacity: 0;
	transform: translateX(var(--notificationSlideOffset, 250px));
}
.transition_notification_leaveTo {
	opacity: 0;
	transform: translateX(calc(-1 * var(--notificationSlideOffset, 250px)));
}

.drawerBlur {
	position: absolute;
	inset: 0;
	display: block;
	pointer-events: none;
}

.menuDrawerBg {
	z-index: var(--MI-layer-drawer, 1001);
}

.menuDrawer {
	position: fixed;
	top: 0;
	left: 0;
	z-index: var(--MI-layer-drawer, 1001);
	height: 100dvh;
	box-sizing: border-box;
	// The drawer is acrylic: the sidebar inside it is transparent.
	background: var(--MI-material-acrylic-bg);
	-webkit-backdrop-filter: var(--MI-material-acrylic-filter);
	backdrop-filter: var(--MI-material-acrylic-filter);
	box-shadow: var(--MI-material-shadow);
}

.widgetsDrawerBg {
	z-index: var(--MI-layer-drawer, 1001);
}

.widgetsDrawer {
	position: fixed;
	top: 0;
	left: 0;
	z-index: var(--MI-layer-drawer, 1001);
	width: min(100vw, 340px);
	height: 100dvh;
	// Edge ProgressiveBlur lives outside the scroller so it is not clipped.
	isolation: isolate;
	background: var(--MI_THEME-bg);
}

.activity { height: calc(100% - 52px); }
.widgetsDrawerBody {
	height: 100%;
	padding: calc(var(--MI-margin) + env(safe-area-inset-top, 0px)) var(--MI-margin) calc(var(--MI-margin) + env(safe-area-inset-bottom, 0px)) !important;
	box-sizing: border-box;
	overflow: auto;
	overscroll-behavior: contain;
}

.widgetsCloseButton {
	padding: 8px;
	display: block;
	margin: 0 auto;
}

.widgetsCloseButton {
	min-width: 44px;
	min-height: 44px;
}

.notifications {
	position: fixed;
	z-index: var(--MI-layer-toast, 3900000);
	padding: 0 var(--MI-margin);
	pointer-events: none;
	display: flex;

	&.notificationsPosition_rightTop,
	&.notificationsPosition_rightBottom {
		--notificationSlideOffset: 250px;
	}

	&.notificationsPosition_leftTop,
	&.notificationsPosition_leftBottom {
		--notificationSlideOffset: -250px;
	}

	&.notificationsPosition_leftTop {
		top: var(--MI-margin);
		left: 0;
	}

	&.notificationsPosition_rightTop {
		top: var(--MI-margin);
		right: 0;
	}

	&.notificationsPosition_leftBottom {
		bottom: calc(var(--MI-minBottomSpacing) + var(--MI-margin));
		left: 0;
	}

	&.notificationsPosition_rightBottom {
		bottom: calc(var(--MI-minBottomSpacing) + var(--MI-margin));
		right: 0;
	}

	&.notificationsStackAxis_vertical {
		width: 250px;

		&.notificationsPosition_leftTop,
		&.notificationsPosition_rightTop {
			flex-direction: column;

			.notification {
				& + .notification {
					margin-top: 8px;
				}
			}
		}

		&.notificationsPosition_leftBottom,
		&.notificationsPosition_rightBottom {
			flex-direction: column-reverse;

			.notification {
				& + .notification {
					margin-bottom: 8px;
				}
			}
		}
	}

	&.notificationsStackAxis_horizontal {
		width: 100%;

		&.notificationsPosition_leftTop,
		&.notificationsPosition_leftBottom {
			flex-direction: row;

			.notification {
				& + .notification {
					margin-left: 8px;
				}
			}
		}

		&.notificationsPosition_rightTop,
		&.notificationsPosition_rightBottom {
			flex-direction: row-reverse;

			.notification {
				& + .notification {
					margin-right: 8px;
				}
			}
		}

		.notification {
			width: 250px;
			flex-shrink: 0;
		}
	}
}

.notification {
	container-type: inline-size;
}
</style>

<style lang="scss">
@keyframes dev-ticker-blink {
	0% { opacity: 1; }
	50% { opacity: 0; }
	100% { opacity: 1; }
}

@keyframes progress-spinner {
	0% {
		transform: rotate(0deg);
	}
	100% {
		transform: rotate(360deg);
	}
}

#wait {
	display: block;
	position: fixed;
	z-index: var(--MI-layer-wait, 4000000);
	top: 15px;
	right: 15px;
	pointer-events: none;

	&::before {
		content: "";
		display: block;
		width: 18px;
		height: 18px;
		box-sizing: border-box;
		border: solid 2px transparent;
		border-top-color: var(--MI_THEME-accent);
		border-left-color: var(--MI_THEME-accent);
		border-radius: 50%;
		animation: progress-spinner 400ms linear infinite;
	}
}

#botWarn {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	margin: auto;
	width: 100%;
	height: max-content;
	text-align: center;
	z-index: var(--MI-layer-systemNotice, 2147483646);
	color: #ff0;
	background: rgba(0, 0, 0, 0.5);
	padding: 4px 7px;
	font-size: 14px;
	pointer-events: none;
	user-select: none;
}

#safemodeWarn {
	@extend #botWarn;
	z-index: var(--MI-layer-systemWarning, 2147483647);
}

#devTicker {
	position: fixed;
	bottom: 0;
	left: 0;
	z-index: var(--MI-layer-systemWarning, 2147483647);
	color: #ff0;
	background: rgba(0, 0, 0, 0.5);
	padding: 4px 5px;
	font-size: 14px;
	pointer-events: none;
	user-select: none;
}
</style>
