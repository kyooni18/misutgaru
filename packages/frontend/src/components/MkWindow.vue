<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<Transition
	:css="asSheet"
	v-bind="transitionHooks"
	:enterActiveClass="prefer.s.animation ? $style.transition_window_enterActive : ''"
	:leaveActiveClass="prefer.s.animation ? $style.transition_window_leaveActive : ''"
	:enterFromClass="prefer.s.animation ? (asSheet ? $style.transition_sheet_enterFrom : $style.transition_window_enterFrom) : ''"
	:leaveToClass="prefer.s.animation ? (asSheet ? $style.transition_sheet_enterFrom : $style.transition_window_leaveTo) : ''"
	appear
	@afterLeave="emit('closed')"
>
	<div v-if="showing" ref="rootEl" :class="[$style.root, { [$style.maximized]: maximized, [$style.sheet]: asSheet, [$style.floating]: asFloating }]">
		<!-- 구름: the floating sheet carries a progressive blur that builds up above it, so the timeline softens instead of meeting an edge. -->
		<div v-if="asFloating" :class="$style.floatingBase" aria-hidden="true"></div>
		<MunIsland v-if="asFloating" :class="$style.floatingBlur" :load="loadBlur" :inputs="floatingBlurInputs" aria-hidden="true"/>
		<!-- The tail points back at the button that opened this window, until it is dragged away. -->
		<div v-if="tether && tethered && !maximized" data-window-tail :class="[$style.tail, $style['tail_' + tether.side]]" :style="tailStyle" aria-hidden="true"></div>
		<div :class="$style.body" class="_shadow" role="dialog" :aria-labelledby="titleId" @pointerdown="onBodyPointerDown" @keydown="onKeydown">
			<div :class="[$style.header, { [$style.mini]: mini }]" @contextmenu.prevent.stop="onContextmenu">
				<span :class="$style.headerLeft">
					<template v-if="!minimized">
						<button v-for="button in buttonsLeft" v-tooltip="button.title" class="_button" :aria-label="button.title" :class="[$style.headerButton, { [$style.highlighted]: button.highlighted }]" @click="button.onClick"><i :class="button.icon"></i></button>
					</template>
				</span>
				<span :id="titleId" :class="$style.headerTitle" @pointerdown.prevent="onHeaderPointerdown">
					<span v-if="!asSheet" :class="$style.grip" aria-hidden="true"></span>
					<slot name="header"></slot>
				</span>
				<span :class="$style.headerRight">
					<template v-if="!minimized">
						<button v-for="button in buttonsRight" v-tooltip="button.title" class="_button" :aria-label="button.title" :class="[$style.headerButton, { [$style.highlighted]: button.highlighted }]" @click="button.onClick"><i :class="button.icon"></i></button>
					</template>
					<template v-if="!asSheet"><button v-if="canResize && minimized" v-tooltip="i18n.ts.windowRestore" class="_button" :aria-label="i18n.ts.windowRestore" :class="$style.headerButton" @click="unMinimize()"><i class="ti ti-maximize"></i></button>
					
					<button v-if="canResize && maximized" v-tooltip="i18n.ts.windowRestore" class="_button" :aria-label="i18n.ts.windowRestore" :class="$style.headerButton" @click="unMaximize()"><i class="ti ti-picture-in-picture"></i></button>
					<button v-else-if="canResize && !maximized && !minimized" v-tooltip="i18n.ts.windowMaximize" class="_button" :aria-label="i18n.ts.windowMaximize" :class="$style.headerButton" @click="maximize()"><i class="ti ti-rectangle"></i></button></template>
					<button v-if="closeButton" v-tooltip="i18n.ts.close" class="_button" :aria-label="i18n.ts.close" :class="$style.headerButton" @click="close()"><i class="ti ti-x"></i></button>
				</span>
			</div>
			<div :class="$style.content">
				<slot></slot>
			</div>
		</div>
		<template v-if="canResize && !minimized && !asSheet">
			<div :class="$style.handleTop" @pointerdown.prevent="onTopHandlePointerdown"></div>
			<div :class="$style.handleRight" @pointerdown.prevent="onRightHandlePointerdown"></div>
			<div :class="$style.handleBottom" @pointerdown.prevent="onBottomHandlePointerdown"></div>
			<div :class="$style.handleLeft" @pointerdown.prevent="onLeftHandlePointerdown"></div>
			<div :class="$style.handleTopLeft" @pointerdown.prevent="onTopLeftHandlePointerdown"></div>
			<div :class="$style.handleTopRight" @pointerdown.prevent="onTopRightHandlePointerdown"></div>
			<div :class="$style.handleBottomRight" @pointerdown.prevent="onBottomRightHandlePointerdown"></div>
			<div :class="$style.handleBottomLeft" @pointerdown.prevent="onBottomLeftHandlePointerdown"></div>
		</template>
	</div>
</Transition>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, provide, useId, useTemplateRef, ref } from 'vue';
import type { MenuItem } from '@/types/menu.js';
import { elementContains } from '@/utility/element-contains.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { shellTier } from '@/utility/shell-tier.js';
import { takeWindowOrigin, liveOriginRect, placeNearOrigin } from '@/utility/window-origin.js';
import type { WindowPlacement } from '@/utility/window-origin.js';
import { ui } from '@@/js/config.js';
import MunIsland from '@/components/MunIsland.vue';

type WindowButton = {
	title: string;
	icon: string;
	onClick: () => void;
	highlighted?: boolean;
};

const minHeight = 50;
const minWidth = 250;

function dragListen(fn: (ev: PointerEvent) => void) {
	window.addEventListener('pointermove', fn);
	const clear = () => {
		dragClear(fn);
	};
	window.addEventListener('pointerup', clear, { once: true });
	window.addEventListener('pointercancel', clear, { once: true });
	window.addEventListener('blur', clear, { once: true });
}

function dragClear(fn: (ev: PointerEvent) => void) {
	window.removeEventListener('pointermove', fn);
}

function capturePointer(evt: PointerEvent) {
	const target = evt.currentTarget;
	if (!(target instanceof HTMLElement)) return;
	if (!target.setPointerCapture) return;

	try {
		target.setPointerCapture(evt.pointerId);
	} catch {
		return;
	}

	const release = () => {
		if (target.hasPointerCapture(evt.pointerId)) {
			target.releasePointerCapture(evt.pointerId);
		}
	};

	window.addEventListener('pointerup', release, { once: true });
	window.addEventListener('pointercancel', release, { once: true });
}

const props = withDefaults(defineProps<{
	initialWidth?: number | null;
	initialHeight?: number | null;
	canResize?: boolean;
	closeButton?: boolean;
	mini?: boolean;
	front?: boolean;
	contextmenu?: MenuItem[] | null;
	buttonsLeft?: WindowButton[];
	buttonsRight?: WindowButton[];
}>(), {
	initialWidth: null,
	initialHeight: null,
	canResize: false,
	closeButton: true,
	mini: false,
	front: false,
	contextmenu: null,
	buttonsLeft: () => [],
	buttonsRight: () => [],
});

const emit = defineEmits<{
	(ev: 'closed'): void;
}>();

// On the compact tier a window is a sheet rising from the bottom, fixed in place.
const asSheet = shellTier.value === 'compact';
// In the 구름 shell the sheet floats: inset from the screen edges, fully rounded,
// over a progressive blur, so the timeline it opened over stays in view.
const asFloating = asSheet && ui === 'gureum';
const loadBlur = () => import('@/hybrid/sidebar.js').then(m => m.sidebarBlur);
const floatingBlurInputs = Object.freeze({ kind: 'sheet' as const, animated: prefer.s.animation });

// The button this window came from. The window grows out of it, points back at
// it and shrinks into it; dragging the window away cuts the tether.
const origin = asSheet ? null : takeWindowOrigin();
const tether = ref<WindowPlacement | null>(null);
const tethered = ref(origin != null);
const tailStyle = computed(() => {
	const point = tether.value?.point;
	if (point == null) return {};
	return tether.value?.side === 'left' || tether.value?.side === 'right' ? { top: `${point.y - 7}px` } : { left: `${point.x - 7}px` };
});

const INITIAL_WINDOW_WIDTH_RATIO = 0.5;
const INITIAL_WINDOW_HEIGHT_RATIO = 0.75;
const INITIAL_WINDOW_WIDTH_MIN = 400; // スクリーンの最小幅に合わせるのはapplyTransormWidthの担当
const INITIAL_WINDOW_WIDTH_MAX = 1000; // 画面幅いっぱいに広がるのを防止するための最大幅
const INITIAL_WINDOW_HEIGHT_MIN = 500; // スクリーンの最小幅に合わせるのはapplyTransormHeightの担当

provide('inWindow', true);

const rootEl = useTemplateRef('rootEl');
const titleId = useId();
const showing = ref(true);
let beforeClickedAt = 0;
const maximized = ref(false);
const minimized = ref(false);
let unResizedTop = '';
let unResizedLeft = '';
let unResizedWidth = '';
let unResizedHeight = '';

function close() {
	showing.value = false;
}

function onKeydown(evt: KeyboardEvent) {
	if (evt.which === 27) { // Esc
		evt.preventDefault();
		evt.stopPropagation();
		close();
	}
}

function onContextmenu(ev: PointerEvent) {
	if (props.contextmenu) {
		os.contextMenu(props.contextmenu, ev);
	}
}

// 最前面へ移動
function top() {
	if (rootEl.value) {
		rootEl.value.style.zIndex = os.claimZIndex(props.front ? 'middle' : 'low').toString();
	}
}

function maximize() {
	if (rootEl.value == null) return;
	maximized.value = true;
	unResizedTop = rootEl.value.style.top;
	unResizedLeft = rootEl.value.style.left;
	unResizedWidth = rootEl.value.style.width;
	unResizedHeight = rootEl.value.style.height;
	rootEl.value.style.top = '0';
	rootEl.value.style.left = '0';
	rootEl.value.style.width = '100%';
	rootEl.value.style.height = '100%';
}

function unMaximize() {
	if (rootEl.value == null) return;
	maximized.value = false;
	rootEl.value.style.top = unResizedTop;
	rootEl.value.style.left = unResizedLeft;
	rootEl.value.style.width = unResizedWidth;
	rootEl.value.style.height = unResizedHeight;
}

function minimize() {
	if (rootEl.value == null) return;
	minimized.value = true;
	unResizedWidth = rootEl.value.style.width;
	unResizedHeight = rootEl.value.style.height;
	rootEl.value.style.width = minWidth + 'px';
	rootEl.value.style.height = props.mini ? '32px' : '39px';
}

function unMinimize() {
	if (rootEl.value == null) return;
	const main = rootEl.value;

	minimized.value = false;
	rootEl.value.style.width = unResizedWidth;
	rootEl.value.style.height = unResizedHeight;
	const browserWidth = window.innerWidth;
	const browserHeight = window.innerHeight;
	const windowWidth = main.offsetWidth;
	const windowHeight = main.offsetHeight;

	const position = main.getBoundingClientRect();
	if (position.top + windowHeight > browserHeight) main.style.top = browserHeight - windowHeight + 'px';
	if (position.left + windowWidth > browserWidth) main.style.left = browserWidth - windowWidth + 'px';
}

function onBodyPointerDown() {
	top();
}

function onDblClick() {
	if (minimized.value) {
		unMinimize();
	} else {
		maximize();
	}
}

function getPositionX(event: PointerEvent) {
	return event.clientX;
}

function getPositionY(event: PointerEvent) {
	return event.clientY;
}

function onHeaderPointerdown(evt: PointerEvent) {
	if (asSheet) return;
	capturePointer(evt);

	// 右クリックはコンテキストメニューを開こうとした可能性が高いため無視
	if ('button' in evt && evt.button === 2) return;

	let beforeMaximized = false;

	if (maximized.value) {
		beforeMaximized = true;
		unMaximize();
	}

	// ダブルクリック判定
	if (Date.now() - beforeClickedAt < 300) {
		beforeClickedAt = Date.now();
		onDblClick();
		return;
	}

	beforeClickedAt = Date.now();

	const main = rootEl.value;
	if (main == null) return;

	if (!elementContains(main, window.document.activeElement)) main.focus();

	const position = main.getBoundingClientRect();

	const clickX = getPositionX(evt);
	const clickY = getPositionY(evt);
	const moveBaseX = beforeMaximized ? parseInt(unResizedWidth, 10) / 2 : clickX - position.left; // TODO: parseIntやめる
	const moveBaseY = beforeMaximized ? 20 : clickY - position.top;
	const browserWidth = window.innerWidth;
	const browserHeight = window.innerHeight;
	const windowWidth = main.offsetWidth;
	const windowHeight = main.offsetHeight;

	function move(x: number, y: number) {
		let moveLeft = x - moveBaseX;
		let moveTop = y - moveBaseY;

		// 下はみ出し
		if (moveTop + windowHeight > browserHeight) moveTop = browserHeight - windowHeight;

		// 左はみ出し
		if (moveLeft < 0) moveLeft = 0;

		// 上はみ出し
		if (moveTop < 0) moveTop = 0;

		// 右はみ出し
		if (moveLeft + windowWidth > browserWidth) moveLeft = browserWidth - windowWidth;

		if (rootEl.value) {
			rootEl.value.style.left = moveLeft + 'px';
			rootEl.value.style.top = moveTop + 'px';
		}
	}

	if (beforeMaximized) {
		move(clickX, clickY);
	}

	// 動かした時
	dragListen(me => {
		const x = getPositionX(me);
		const y = getPositionY(me);

		tethered.value = false;
		move(x, y);
	});
}

// 上ハンドル掴み時
function onTopHandlePointerdown(evt: PointerEvent) {
	capturePointer(evt);

	const main = rootEl.value;
	// どういうわけかnullになることがある
	if (main == null) return;

	const base = getPositionY(evt);
	const computedStyle = getComputedStyle(main, '');
	const height = parseInt(computedStyle.height, 10);
	const top = parseInt(computedStyle.top, 10);

	// 動かした時
	dragListen(me => {
		const move = getPositionY(me) - base;
		if (top + move > 0) {
			if (height + -move > minHeight) {
				applyTransformHeight(height + -move);
				applyTransformTop(top + move);
			} else { // 最小の高さより小さくなろうとした時
				applyTransformHeight(minHeight);
				applyTransformTop(top + (height - minHeight));
			}
		} else { // 上のはみ出し時
			applyTransformHeight(top + height);
			applyTransformTop(0);
		}
	});
}

// 右ハンドル掴み時
function onRightHandlePointerdown(evt: PointerEvent) {
	capturePointer(evt);

	const main = rootEl.value;
	if (main == null) return;

	const base = getPositionX(evt);
	const computedStyle = getComputedStyle(main, '');
	const width = parseInt(computedStyle.width, 10);
	const left = parseInt(computedStyle.left, 10);
	const browserWidth = window.innerWidth;

	// 動かした時
	dragListen(me => {
		const move = getPositionX(me) - base;
		if (left + width + move < browserWidth) {
			if (width + move > minWidth) {
				applyTransformWidth(width + move);
			} else { // 最小の幅より小さくなろうとした時
				applyTransformWidth(minWidth);
			}
		} else { // 右のはみ出し時
			applyTransformWidth(browserWidth - left);
		}
	});
}

// 下ハンドル掴み時
function onBottomHandlePointerdown(evt: PointerEvent) {
	capturePointer(evt);

	const main = rootEl.value;
	if (main == null) return;

	const base = getPositionY(evt);
	const computedStyle = getComputedStyle(main, '');
	const height = parseInt(computedStyle.height, 10);
	const top = parseInt(computedStyle.top, 10);
	const browserHeight = window.innerHeight;

	// 動かした時
	dragListen(me => {
		const move = getPositionY(me) - base;
		if (top + height + move < browserHeight) {
			if (height + move > minHeight) {
				applyTransformHeight(height + move);
			} else { // 最小の高さより小さくなろうとした時
				applyTransformHeight(minHeight);
			}
		} else { // 下のはみ出し時
			applyTransformHeight(browserHeight - top);
		}
	});
}

// 左ハンドル掴み時
function onLeftHandlePointerdown(evt: PointerEvent) {
	capturePointer(evt);

	const main = rootEl.value;
	if (main == null) return;

	const base = getPositionX(evt);
	const computedStyle = getComputedStyle(main, '');
	const width = parseInt(computedStyle.width, 10);
	const left = parseInt(computedStyle.left, 10);

	// 動かした時
	dragListen(me => {
		const move = getPositionX(me) - base;
		if (left + move > 0) {
			if (width + -move > minWidth) {
				applyTransformWidth(width + -move);
				applyTransformLeft(left + move);
			} else { // 最小の幅より小さくなろうとした時
				applyTransformWidth(minWidth);
				applyTransformLeft(left + (width - minWidth));
			}
		} else { // 左のはみ出し時
			applyTransformWidth(left + width);
			applyTransformLeft(0);
		}
	});
}

// 左上ハンドル掴み時
function onTopLeftHandlePointerdown(evt: PointerEvent) {
	onTopHandlePointerdown(evt);
	onLeftHandlePointerdown(evt);
}

// 右上ハンドル掴み時
function onTopRightHandlePointerdown(evt: PointerEvent) {
	onTopHandlePointerdown(evt);
	onRightHandlePointerdown(evt);
}

// 右下ハンドル掴み時
function onBottomRightHandlePointerdown(evt: PointerEvent) {
	onBottomHandlePointerdown(evt);
	onRightHandlePointerdown(evt);
}

// 左下ハンドル掴み時
function onBottomLeftHandlePointerdown(evt: PointerEvent) {
	onBottomHandlePointerdown(evt);
	onLeftHandlePointerdown(evt);
}

// 高さを適用
function applyTransformHeight(height: number) {
	if (height > window.innerHeight) height = window.innerHeight;
	if (rootEl.value) rootEl.value.style.height = height + 'px';
}

// 幅を適用
function applyTransformWidth(width: number) {
	if (width > window.innerWidth) width = window.innerWidth;
	if (rootEl.value) rootEl.value.style.width = width + 'px';
}

// Y座標を適用
function applyTransformTop(top: number) {
	if (rootEl.value) rootEl.value.style.top = top + 'px';
}

// X座標を適用
function applyTransformLeft(left: number) {
	if (rootEl.value) rootEl.value.style.left = left + 'px';
}

function onBrowserResize() {
	if (asSheet) return;
	const main = rootEl.value;
	if (main == null) return;

	const position = main.getBoundingClientRect();
	const browserWidth = window.innerWidth;
	const browserHeight = window.innerHeight;
	const windowWidth = main.offsetWidth;
	const windowHeight = main.offsetHeight;
	if (position.left < 0) main.style.left = '0'; // 左はみ出し
	if (position.top + windowHeight > browserHeight) main.style.top = browserHeight - windowHeight + 'px'; // 下はみ出し
	if (position.left + windowWidth > browserWidth) main.style.left = browserWidth - windowWidth + 'px'; // 右はみ出し
	if (position.top < 0) main.style.top = '0'; // 上はみ出し
}

// Size, then position beside the opening button when there is room, else centred.
// Applied from the transition's before-enter hook so the enter animation measures
// the final box.
function onBeforeEnter(el: Element) {
	const node = el as HTMLElement;
	let initialWidth = props.initialWidth;
	let initialHeight = props.initialHeight;

	if (initialWidth == null) initialWidth = Math.min(Math.max(Math.round(window.innerWidth * INITIAL_WINDOW_WIDTH_RATIO), INITIAL_WINDOW_WIDTH_MIN), INITIAL_WINDOW_WIDTH_MAX);
	if (initialHeight == null) initialHeight = Math.max(Math.round(window.innerHeight * INITIAL_WINDOW_HEIGHT_RATIO), INITIAL_WINDOW_HEIGHT_MIN);

	initialWidth = Math.min(initialWidth, window.innerWidth);
	initialHeight = Math.min(initialHeight, window.innerHeight);

	if (origin) {
		tether.value = placeNearOrigin(origin.rect, initialWidth, initialHeight);
		if (tether.value == null) tethered.value = false;
	}

	const placed = tether.value;
	const width = placed?.width ?? initialWidth;
	const height = placed?.height ?? initialHeight;
	node.style.width = width + 'px';
	node.style.height = height + 'px';
	node.style.left = (placed?.left ?? (window.innerWidth - width) / 2) + 'px';
	node.style.top = (placed?.top ?? (window.innerHeight - height) / 2) + 'px';
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// The unfolded card is a circle reveal centred on the tail tip, scaled down and
// moved onto the button's centre; the open and close animations run between
// that state and the resting one.
function foldedState(node: HTMLElement, tip: { x: number; y: number }) {
	const box = node.getBoundingClientRect();
	const o = liveOriginRect(origin!);
	const scale = 0.2;
	const dx = o.left + o.width / 2 - (box.left + tip.x);
	const dy = o.top + o.height / 2 - (box.top + tip.y);
	return {
		clipPath: `circle(${Math.min(o.width, o.height) / 2 / scale}px at ${tip.x}px ${tip.y}px)`,
		transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
		transformOrigin: `${tip.x}px ${tip.y}px`,
		opacity: 0.2,
	};
}

function openState(node: HTMLElement, tip: { x: number; y: number }) {
	const w = node.offsetWidth;
	const h = node.offsetHeight;
	const far = Math.hypot(Math.max(tip.x, w - tip.x), Math.max(tip.y, h - tip.y)) + 80;
	return {
		clipPath: `circle(${far}px at ${tip.x}px ${tip.y}px)`,
		transform: 'translate(0px, 0px) scale(1)',
		transformOrigin: `${tip.x}px ${tip.y}px`,
		opacity: 1,
	};
}

// The button the window came from reacts: pressed in as it opens, popping back out when the window lands in it.
function pulseOrigin(frames: Keyframe[], duration: number) {
	if (origin == null || !origin.el.isConnected) return;
	try {
		origin.el.animate(frames, { duration, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.4)' });
	} catch {
		// Not animatable (e.g. detached): the window animation alone is enough.
	}
}

function onEnter(el: Element, done: () => void) {
	const node = el as HTMLElement;
	if (!prefer.s.animation || reducedMotion.matches) {
		done();
		return;
	}

	const placed = tether.value;
	const tail = node.querySelector('[data-window-tail]');
	let anim: Animation;
	if (origin && placed && tethered.value) {
		anim = node.animate([foldedState(node, placed.point), openState(node, placed.point)], { duration: 420, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)' });
		pulseOrigin([{ transform: 'scale(1)' }, { transform: 'scale(0.86)', offset: 0.3 }, { transform: 'scale(1)' }], 380);
		tail?.animate([{ opacity: 0, scale: '0' }, { opacity: 1, scale: '1' }], { duration: 220, delay: 180, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.5)', fill: 'backwards' });
	} else {
		anim = node.animate([{ opacity: 0, transform: 'translateY(10px) scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.1)' });
	}
	anim.onfinish = () => done();
	anim.oncancel = () => done();
}

function onLeave(el: Element, done: () => void) {
	const node = el as HTMLElement;
	if (!prefer.s.animation || reducedMotion.matches) {
		done();
		return;
	}

	const placed = tether.value;
	let anim: Animation;
	if (origin && placed && tethered.value && !maximized.value && !minimized.value) {
		node.querySelector('[data-window-tail]')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' });
		anim = node.animate([openState(node, placed.point), foldedState(node, placed.point)], { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.75, 0.2)', fill: 'forwards' });
		anim.onfinish = () => {
			pulseOrigin([{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.35 }, { transform: 'scale(1)' }], 360);
			done();
		};
	} else {
		anim = node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(0.97)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
		anim.onfinish = () => done();
	}
	anim.oncancel = () => done();
}

const transitionHooks = asSheet ? {} : { onBeforeEnter, onEnter, onLeave };

onMounted(() => {
	if (asSheet) {
		top();
		window.addEventListener('resize', onBrowserResize);
		return;
	}
	// 他のウィンドウ内のボタンなどを押してこのウィンドウが開かれた場合、親が最前面になろうとするのでそれに隠されないようにする
	top();

	window.addEventListener('resize', onBrowserResize);
});

onBeforeUnmount(() => {
	window.removeEventListener('resize', onBrowserResize);
});

defineExpose({
	close,
});
</script>

<style lang="scss" module>
.transition_window_enterActive {
	transition: opacity 0.18s ease-out, transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15) !important;
}
.transition_window_leaveActive {
	transition: opacity 0.14s ease-in, transform 0.14s ease-in !important;
}
.transition_window_enterFrom,
.transition_window_leaveTo {
	pointer-events: none;
	opacity: 0;
	transform: translateY(10px) scale(0.96);
}

.transition_sheet_enterFrom {
	pointer-events: none;
	transform: translateY(100%);
}

.root.sheet {
	top: auto !important;
	left: 0 !important;
	right: 0;
	bottom: 0;
	width: 100% !important;
	height: calc(100dvh - 48px - env(safe-area-inset-top, 0px)) !important;

	&.transition_window_enterActive, &.transition_window_leaveActive {
		transition: transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1) !important;
	}

	> .body {
		border-radius: 20px 20px 0 0;
		padding-bottom: env(safe-area-inset-bottom, 0px);
		box-sizing: border-box;
	}

	@media (prefers-reduced-motion: reduce) {
		&.transition_window_enterActive, &.transition_window_leaveActive {
			transition: none !important;
		}
	}
}

.root.sheet.floating {
	left: 8px !important;
	right: 8px;
	bottom: calc(8px + env(safe-area-inset-bottom, 0px));
	width: auto !important;
	height: calc(100dvh - 72px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)) !important;

	> .body {
		position: relative;
		border-radius: 24px;
		padding-bottom: 0;
		// Short pages must not leave a see-through gap under their content.
		background: var(--MI_THEME-bg);
		box-shadow: 0 0 0 0.5px var(--MI_THEME-divider), 0 16px 48px rgba(0, 0, 0, 0.28);
	}
}

// The ramp lives only in the strip above the sheet: spread over the full
// height it reached barely any blur where it is actually visible.
.floatingBlur {
	position: absolute;
	left: -8px;
	right: -8px;
	top: -120px;
	height: 144px;
	z-index: -1;
	display: block;
	pointer-events: none;
}

// Full blur behind the sheet, showing in the inset gaps at the sides and bottom.
.floatingBase {
	position: absolute;
	left: -8px;
	right: -8px;
	top: 24px;
	bottom: calc(-8px - env(safe-area-inset-bottom, 0px));
	z-index: -1;
	pointer-events: none;
	backdrop-filter: blur(22px);
	-webkit-backdrop-filter: blur(22px);
}

.root {
	// universal.vueとかで直接--MI-stickyBottomが定義されていたりするのでリセット
	--MI-stickyTop: 0;
	--MI-stickyBottom: 0;

	position: fixed;
	top: 0;
	left: 0;

	&.maximized {
		> .body {
			border-radius: 0;
		}
	}
}

.body {
	overflow: clip;
	display: flex;
	flex-direction: column;
	contain: content;
	width: 100%;
	height: 100%;
	// A floating popup card, not an OS window: generous radius and a soft,
	// layered shadow so it lifts off the page.
	border-radius: 18px;
	box-shadow: 0 0 0 0.5px var(--MI_THEME-divider), 0 2px 6px rgba(0, 0, 0, 0.08), 0 18px 48px rgba(0, 0, 0, 0.26);
}

.header {
	// Roomy, borderless title strip that melts into the content.
	--height: 44px;

	display: flex;
	align-items: center;
	position: relative;
	z-index: 1;
	flex-shrink: 0;
	user-select: none;
	height: var(--height);
	padding: 0 4px;
	padding: 0 8px;
	background: var(--MI_THEME-panel);
	font-size: 0.9em;
	font-weight: 700;

	&.mini {
		--height: 34px;
	}
}

.headerButton {
	height: calc(var(--height) - 12px);
	width: calc(var(--height) - 12px);
	border-radius: 50%;
	opacity: 0.6;

	&:hover {
		opacity: 1;
		background: color(from var(--MI_THEME-fg) srgb r g b / 0.08);
	}

	&.highlighted {
		opacity: 1;
		color: var(--MI_THEME-accent);
	}
}

.headerLeft {
	margin-right: 8px;
}

.headerRight {
	display: flex;
	min-width: 8px;
}

.headerTitle {
	flex: 1;
	position: relative;
	line-height: var(--height);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	cursor: grab;
	touch-action: none;

	&:active {
		cursor: grabbing;
	}
}

// The pointer tail: a rotated square on the edge facing the button, borders on
// its two outward sides only. The body paints over its inner half.
.tail {
	position: absolute;
	width: 14px;
	height: 14px;
	background: var(--MI_THEME-panel);
	transform: rotate(45deg);
	pointer-events: none;
}

.tail_right {
	left: -7px;
	border-left: 0.5px solid var(--MI_THEME-divider);
	border-bottom: 0.5px solid var(--MI_THEME-divider);
}

.tail_left {
	right: -7px;
	border-top: 0.5px solid var(--MI_THEME-divider);
	border-right: 0.5px solid var(--MI_THEME-divider);
}

.tail_bottom {
	top: -7px;
	border-top: 0.5px solid var(--MI_THEME-divider);
	border-left: 0.5px solid var(--MI_THEME-divider);
}

.tail_top {
	bottom: -7px;
	border-bottom: 0.5px solid var(--MI_THEME-divider);
	border-right: 0.5px solid var(--MI_THEME-divider);
}

// A small grabber pill hinting that the card can be dragged.
.grip {
	position: absolute;
	top: 5px;
	left: 50%;
	width: 32px;
	height: 4px;
	margin-left: -16px;
	border-radius: 2px;
	background: color(from var(--MI_THEME-fg) srgb r g b / 0.18);
}

.content {
	flex: 1;
	overflow: auto;
	background: var(--MI_THEME-panel);
	container-type: size;
	// Keep scrolling content from poking through the rounded corners.
	border-radius: 0 0 18px 18px;
}

$handleSize: 8px;

.handle {
	position: absolute;
	touch-action: none;
}

.handleTop {
	composes: handle;
	top: -($handleSize);
	left: 0;
	width: 100%;
	height: $handleSize;
	cursor: ns-resize;
}

.handleRight {
	composes: handle;
	top: 0;
	right: -($handleSize);
	width: $handleSize;
	height: 100%;
	cursor: ew-resize;
}

.handleBottom {
	composes: handle;
	bottom: -($handleSize);
	left: 0;
	width: 100%;
	height: $handleSize;
	cursor: ns-resize;
}

.handleLeft {
	composes: handle;
	top: 0;
	left: -($handleSize);
	width: $handleSize;
	height: 100%;
	cursor: ew-resize;
}

.handleTopLeft {
	composes: handle;
	top: -($handleSize);
	left: -($handleSize);
	width: $handleSize * 2;
	height: $handleSize * 2;
	cursor: nwse-resize;
}

.handleTopRight {
	composes: handle;
	top: -($handleSize);
	right: -($handleSize);
	width: $handleSize * 2;
	height: $handleSize * 2;
	cursor: nesw-resize;
}

.handleBottomRight {
	composes: handle;
	bottom: -($handleSize);
	right: -($handleSize);
	width: $handleSize * 2;
	height: $handleSize * 2;
	cursor: nwse-resize;
}

.handleBottomLeft {
	composes: handle;
	bottom: -($handleSize);
	left: -($handleSize);
	width: $handleSize * 2;
	height: $handleSize * 2;
	cursor: nesw-resize;
}
</style>
