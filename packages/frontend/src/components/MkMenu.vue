<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->
<template>
<MunIsland :load="loadMenu" :inputs="inputs" :services="services" @error="onError"/>
</template>

<script lang="ts" setup>
// Application boundary only. The native island owns all menu rows, switches,
// submenus, keyboard/focus handling, prediction cones, motion and blur.
import { computed, getCurrentInstance, inject, onBeforeUnmount, shallowRef } from 'vue';
import { url } from '@@/js/config.js';
import MunIsland from './MunIsland.vue';
import type { MkABehavior } from './global/MkA.vue';
import type { MenuItem } from '@/types/menu.js';
import type { MenuHandle, MenuInputs, MenuServices } from '@/hybrid/menu-types.js';
import { createMenuFeed } from '@/hybrid/menu-vue.js';
import { isTouchUsing } from '@/utility/touch.js';
import { attachTooltip } from '@/directives/tooltip.js';
import { useRouter } from '@/router.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import * as os from '@/os.js';

const props = defineProps<{
	items: MenuItem[];
	label?: string;
	asDrawer?: boolean;
	presentation?: 'popup' | 'drawer' | 'floating' | 'dialog';
	align?: 'center' | string;
	width?: number;
	maxHeight?: number;
	debugDisablePredictionCone?: boolean;
	debugShowPredictionCone?: boolean;
}>();
const emit = defineEmits<{
	(ev: 'close', actioned?: boolean): void;
	(ev: 'hide'): void;
	(ev: 'closing'): void;
	(ev: 'ready'): void;
}>();
const loadMenu = () => import('@/hybrid/menu.js').then(module => module.menuIsland);
const router = useRouter();
const behavior = inject<MkABehavior>('linkNavigationBehavior', null);
const inWindow = inject<boolean>('inWindow', false);
const nested = inject<boolean>('isNestingMenu', false);
const instance = getCurrentInstance()!;
// Preserve inherited injection context for explicit legacy leaf components.
const context = { ...instance.appContext, provides: (instance as typeof instance & { provides: Record<string | symbol, unknown> }).provides };
const feed = createMenuFeed(() => props.items, context, {
	navigate(to, event) {
		if (event.metaKey || event.altKey || event.ctrlKey) return;
		event.preventDefault();
		if (behavior === 'browser') {
			if (inWindow) window.open(to, '_blank', 'noopener'); else window.location.href = to;
		} else if (behavior === 'window' || event.shiftKey) os.pageWindow(to);
		else router.pushByPath(to);
	},
	contextmenu(to, event) {
		event.preventDefault(); event.stopPropagation();
		if (window.getSelection()?.toString()) return;
		os.contextMenu([
			{ type: 'label', text: to },
			{ icon: 'ti ti-app-window', text: i18n.ts.openInWindow, action: () => os.pageWindow(to) },
			{ icon: 'ti ti-player-eject', text: i18n.ts.showInPage, action: () => router.pushByPath(to, 'forcePage') },
			{ type: 'divider' },
			{ icon: 'ti ti-external-link', text: i18n.ts.openInNewTab, action: () => { window.open(to, '_blank', 'noopener'); } },
			{ icon: 'ti ti-link', text: i18n.ts.copyLink, action: () => { copyToClipboard(`${url}${to}`); } },
		], event);
	},
});
const entries = shallowRef(feed.getSnapshot());
const unsubscribe = feed.subscribe(value => { entries.value = value; });
const inputs = computed<MenuInputs>(() => ({
	items: entries.value, label: props.label, asDrawer: props.asDrawer, align: props.align, width: props.width, maxHeight: props.maxHeight,
	big: isTouchUsing, nested, animated: prefer.s.animation, presentation: props.presentation,
	viewportBlur: props.presentation === 'floating' && prefer.s.useProgressiveBlurForModal,
	debugDisablePredictionCone: props.debugDisablePredictionCone, debugShowPredictionCone: props.debugShowPredictionCone,
}));
let handle: MenuHandle | undefined;
const services: MenuServices = {
	close: actioned => emit('close', actioned),
	hide: () => emit('hide'),
	closing: () => emit('closing'),
	ready(value) { handle = value; emit('ready'); },
	tooltip(text) {
		let cleanup: (() => void) | undefined;
		return element => { cleanup?.(); cleanup = element ? attachTooltip(element, text) : undefined; };
	},
	onText: i18n.ts.itsOn, offText: i18n.ts.itsOff,
};

function onError(error: unknown) { console.error('Native menu failed', error); emit('close', false); }

function close(actioned = false) {
	if (handle) return handle.close(actioned);
	// Dismiss immediately even if the lazy native renderer is still loading.
	emit('closing');
	emit('close', actioned);
	return Promise.resolve();
}

onBeforeUnmount(() => { unsubscribe(); feed.dispose(); });
defineExpose({ close });
</script>
