<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
A slide-over sheet, which replaced floating windows. It slides in from the
trailing edge (rises from the bottom on the compact tier); only one is on screen
at a time, so opening another replaces it. There are no window controls. Pull it by its header towards the edge to
dismiss it. Motion comes from the Mün spring engine in hybrid/stack-sheet.ts.
-->

<template>
<div
	ref="rootEl"
	:class="[$style.root, axis === 'y' ? $style.bottom : $style.side]"
	:style="sizeStyle"
	role="dialog"
	:aria-labelledby="titleId"
	@pointerdown="top"
	@keydown="onKeydown"
>
	<MunIsland :class="$style.blur" :load="loadBlur" :inputs="blurInputs"/>
	<div :class="$style.body">
		<div :class="[$style.header, { [$style.mini]: mini }]" @contextmenu.prevent.stop="onContextmenu" @pointerdown="onHeaderPointerdown">
			<span v-if="axis === 'y'" :class="$style.grip" aria-hidden="true"></span>
			<MunIsland :class="$style.headerSide" :load="loadControls" :inputs="leftInputs" :services="leftServices"/>
			<span :id="titleId" :class="$style.headerTitle"><slot name="header"></slot></span>
			<MunIsland :class="$style.headerSide" :load="loadControls" :inputs="rightInputs" :services="rightServices"/>
		</div>
		<div :class="$style.content">
			<slot></slot>
		</div>
	</div>
</div>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, provide, useId, useTemplateRef } from 'vue';
import type { MenuItem } from '@/types/menu.js';
import type { StackSheet } from '@/hybrid/stack-sheet.js';
import type { SheetControl, SheetControlsInputs, SheetControlsServices } from '@/hybrid/sheet-controls.js';
import MunIsland from '@/components/MunIsland.vue';
import * as os from '@/os.js';
import { DI } from '@/di.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { shellTier } from '@/utility/shell-tier.js';
import { takeSheetOrigin } from '@/utility/sheet-origin.js';

type WindowButton = {
	title: string;
	icon: string;
	onClick: () => void;
	highlighted?: boolean;
};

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

provide('inWindow', true);

const axis = shellTier.value === 'compact' ? 'y' : 'x';
// The button that opened this sheet; it pops out of it (wide layouts only).
const taken = takeSheetOrigin();
const origin = axis === 'x' ? taken : null;
const rootEl = useTemplateRef('rootEl');
const titleId = useId();
let sheet: StackSheet | null = null;
let closing = false;

const sizeStyle = computed(() => {
	if (axis === 'y') return {};
	const width = props.initialWidth ?? 520;
	return { '--sheet-width': `${Math.max(360, width)}px` };
});

provide(DI.floatingSheet, true);
const loadBlur = () => import('@/hybrid/popup-blur.js').then(m => m.sheetBlur);
const blurInputs = Object.freeze({ amount: 1, vertical: axis === 'y' });
const loadControls = () => import('@/hybrid/sheet-controls.js').then(m => m.sheetControls);

function controlsOf(buttons: WindowButton[], prefix: string): SheetControl[] {
	return buttons.map((b, i) => Object.freeze({ key: `${prefix}${i}`, icon: b.icon, title: b.title, highlighted: b.highlighted }));
}

const leftInputs = computed<SheetControlsInputs>(() => Object.freeze({ buttons: Object.freeze(controlsOf(props.buttonsLeft, 'l')) }));
const rightInputs = computed<SheetControlsInputs>(() => Object.freeze({
	buttons: Object.freeze([
		...controlsOf(props.buttonsRight, 'r'),
		...(props.closeButton ? [Object.freeze({ key: 'close', icon: 'ti ti-x', title: i18n.ts.close })] : []),
	]),
}));
const leftServices = Object.freeze<SheetControlsServices>({ press: key => props.buttonsLeft[Number(key.slice(1))]?.onClick() });
const rightServices = Object.freeze<SheetControlsServices>({
	press: key => { if (key === 'close') void close(); else props.buttonsRight[Number(key.slice(1))]?.onClick(); },
});

function top() {
	if (rootEl.value) rootEl.value.style.zIndex = os.claimZIndex(props.front ? 'middle' : 'low').toString();
}

async function close() {
	if (closing) return;
	closing = true;
	await sheet?.close();
	emit('closed');
}

function onKeydown(ev: KeyboardEvent) {
	if (ev.key === 'Escape') {
		ev.preventDefault();
		ev.stopPropagation();
		void close();
	}
}

function onContextmenu(ev: PointerEvent) {
	if (props.contextmenu) os.contextMenu(props.contextmenu, ev);
}

function onHeaderPointerdown(ev: PointerEvent) {
	if ((ev.target as Element).closest('button')) return;
	sheet?.beginDrag(ev);
}

onMounted(async () => {
	top();
	const { StackSheet } = await import('@/hybrid/stack-sheet.js');
	if (rootEl.value == null || closing) return;
	sheet = new StackSheet(rootEl.value, axis, prefer.s.animation, () => void close(), origin);
	sheet.open();
});

onBeforeUnmount(() => {
	sheet?.dispose();
});

defineExpose({
	close,
});
</script>

<style lang="scss" module>
.root {
	// universal.vueとかで直接--MI-stickyBottomが定義されていたりするのでリセット
	--MI-stickyTop: 0;
	--MI-stickyBottom: 0;
	--sheet-dim: 0;

	position: fixed;
	box-sizing: border-box;
	// Start off-screen until the driver paints its first frame.
	transform: translate3d(110%, 0, 0);
	will-change: transform;

	&.bottom { transform: translate3d(0, 110%, 0); }
}

.side {
	top: 10px;
	bottom: 10px;
	right: 10px;
	width: min(var(--sheet-width, 520px), calc(100vw - 20px));
	transform-origin: 100% 50%;

}

.bottom {
	left: 0;
	right: 0;
	bottom: 0;
	height: calc(100dvh - 48px - env(safe-area-inset-top, 0px));
	transform-origin: 50% 0;
}

// No panel: the sheet is only the progressive blur of what is behind it.
.blur {
	position: absolute;
	// Reaches past the sheet so the blur feathers out instead of ending in an edge.
	inset: -10px -10px -10px -140px;
	pointer-events: none;

	.bottom > & { inset: -96px 0 0 0; }
}

.body {
	position: relative;
	display: flex;
	flex-direction: column;
	overflow: clip;
	contain: content;
	width: 100%;
	height: 100%;

	.bottom > & {
		padding-bottom: env(safe-area-inset-bottom, 0px);
		box-sizing: border-box;
	}

	// Sheets pushed back in the stack dim, so the top one reads as current.
	&::after {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
		background: #000;
		opacity: var(--sheet-dim);
	}
}

.header {
	opacity: var(--sheet-presence, 1);
	--height: 48px;

	position: relative;
	z-index: 1;
	display: flex;
	align-items: center;
	flex-shrink: 0;
	height: var(--height);
	padding: 0 8px;
	user-select: none;
	touch-action: none;
	cursor: grab;
	font-size: 0.9em;
	font-weight: bold;

	&:active { cursor: grabbing; }

	&.mini { --height: 38px; }
}

.grip {
	position: absolute;
	top: 6px;
	left: 50%;
	width: 36px;
	height: 4px;
	margin-left: -18px;
	border-radius: 999px;
	background: var(--MI_THEME-divider);
}

.headerSide {
	display: flex;
	min-width: 8px;
	height: 100%;
}

.headerTitle {
	flex: 1;
	padding: 0 6px;
	line-height: var(--height);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.content {
	// The page inside floats on the sheet's blur too: its own page and panel
	// fills would otherwise paint an opaque card inside the float.
	--MI_THEME-bg: transparent;
	--MI_THEME-panel: transparent;
	--MI_THEME-acrylicBg: transparent;
	--MI_THEME-acrylicPanel: transparent;
	opacity: var(--sheet-presence, 1);
	flex: 1;
	overflow: auto;
	container-type: size;
}
</style>
