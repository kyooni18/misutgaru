<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="[$style.root, { '_forceShrinkSpacer': isMobile }]">
	<XTitlebar v-if="prefer.r.showTitlebar.value" style="flex-shrink: 0;"/>

	<div :class="$style.nonTitlebarArea">
		<XSidebar v-if="!isMobile" :class="$style.sidebar" :widgetsVisible="sideFits ? activityVisible : undefined" @widgets="toggleWidgets"/>

		<div :class="[$style.contents, !isMobile && prefer.r.showTitlebar.value ? $style.withSidebarAndTitlebar : null]" @contextmenu.stop="onContextmenu">
			<div>
				<!-- One notice at a time, most urgent first (notice-queue.ts). -->
				<XReloadSuggestion v-if="currentNotice === 'reload'"/>
				<XThemePreviewing v-else-if="currentNotice === 'themePreview'"/>
				<XPreferenceRestore v-else-if="currentNotice === 'restoreBackup'"/>
				<XAnnouncements v-else-if="currentNotice === 'announcements'"/>
				<XStatusBars :class="$style.statusbars"/>
			</div>
			<!-- The page landmark: named after the page, and where focus lands after following a navigation link. -->
			<main id="MI-main" ref="mainEl" tabindex="-1" :aria-label="pageMetadata?.title" :class="$style.content">
				<StackingRouterView v-if="prefer.s['experimental.stackingRouterView']" :class="$style.contentInner"/>
				<RouterView v-else :class="$style.contentInner"/>
			</main>
			<XMobilePostButton v-if="isMobile" :dock="timelineDock"/>
		</div>
		<XActivity v-if="sideFits && activityVisible && !widgetsShowing" :class="$style.widgets"/>
	</div>

	<XCommon v-model:drawerMenuShowing="drawerMenuShowing" v-model:widgetsShowing="widgetsShowing" useActivity/>
</div>
</template>

<script lang="ts" setup>
import { defineAsyncComponent, provide, computed, nextTick, ref, useTemplateRef } from 'vue';
import { instanceName } from '@@/js/config.js';
import { isLink } from '@@/js/is-link.js';
import XCommon from './_common_/common.vue';
import type { PageMetadata } from '@/page.js';
import XMobilePostButton from '@/ui/_common_/mobile-post-button.vue';
import XPreferenceRestore from '@/ui/_common_/PreferenceRestore.vue';
import XReloadSuggestion from '@/ui/_common_/ReloadSuggestion.vue';
import XThemePreviewing from '@/ui/_common_/ThemePreviewing.vue';
import XTitlebar from '@/ui/_common_/titlebar.vue';
import XSidebar from '@/ui/_common_/sidebar.vue';
import { currentNotice } from '@/ui/_common_/notice-queue.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { provideMetadataReceiver, provideReactiveMetadata } from '@/page.js';
import { shellTier, widgetsSideFits } from '@/utility/shell-tier.js';
import { miLocalStorage } from '@/local-storage.js';
import { mainRouter } from '@/router.js';
import { prefer } from '@/preferences.js';
import { DI } from '@/di.js';

const XActivity = defineAsyncComponent(() => import('./_common_/activity.vue'));
const XStatusBars = defineAsyncComponent(() => import('@/ui/_common_/statusbars.vue'));
const XAnnouncements = defineAsyncComponent(() => import('@/ui/_common_/announcements.vue'));

const isRoot = computed(() => mainRouter.currentRoute.value.name === 'index');

// The shell tier (compact / rail / sidebar) comes from one matchMedia module,
// so it follows window resizes and short landscape phones.
const isMobile = computed(() => shellTier.value === 'compact');

const timelineDock = computed(() => !!$i && (isRoot.value || mainRouter.currentRoute.value.path === '/timeline') && isMobile.value && !prefer.s.showPageTabBarBottom);
const pageMetadata = ref<null | PageMetadata>(null);
const widgetsShowing = ref(false);
const activityVisible = ref(true);
const sideFits = computed(() => widgetsSideFits.value && pageMetadata.value?.role !== 'workspace');

function toggleWidgets() {
	if (sideFits.value) activityVisible.value = !activityVisible.value;
	else widgetsShowing.value = true;
}

provide(DI.router, mainRouter);
provideMetadataReceiver((metadataGetter) => {
	const info = metadataGetter();
	pageMetadata.value = info;
	if (pageMetadata.value) {
		if (isRoot.value && pageMetadata.value.title === instanceName) {
			window.document.title = pageMetadata.value.title;
		} else {
			window.document.title = `${pageMetadata.value.title} | ${instanceName}`;
		}
	}
});
provideReactiveMetadata(pageMetadata);

const drawerMenuShowing = ref(false);
provide(DI.mobileShell, {
	openDrawer: () => { drawerMenuShowing.value = true; },
	openWidgets: toggleWidgets,
	isMobile,
	timelineDock,
});

const mainEl = useTemplateRef('mainEl');

// Navigation replaces the route content itself. Do not animate its entire parent:
// doing so also moves the sticky header and stacks animations on rapid navigation.
mainRouter.on('change', () => {
	// Someone who followed a link outside the page (the sidebar or rail) lands in
	// the new page instead of back at the top of the navigation. Links inside the
	// page keep their focus; the phone drawer returns focus itself when it closes.
	const active = window.document.activeElement;
	const fromShell = !drawerMenuShowing.value && active instanceof HTMLElement && active !== window.document.body && !mainEl.value?.contains(active);
	drawerMenuShowing.value = false;
	if (fromShell) nextTick(() => mainEl.value?.focus({ preventScroll: true }));
});

if (window.innerWidth > 1024) {
	const tempUI = miLocalStorage.getItem('ui_temp');
	if (tempUI) {
		miLocalStorage.setItem('ui', tempUI);
		miLocalStorage.removeItem('ui_temp');
		window.location.reload();
	}
}

function onContextmenu(ev: PointerEvent) {
	if (isLink(ev.target as HTMLElement)) return;
	if (['INPUT', 'TEXTAREA', 'IMG', 'VIDEO', 'CANVAS'].includes((ev.target as HTMLElement).tagName) || (ev.target as HTMLElement).attributes.getNamedItem('contenteditable') != null) return;
	if (window.getSelection()?.toString() !== '') return;
	const path = mainRouter.getCurrentFullPath();
	os.contextMenu([{
		type: 'label',
		text: path,
	}, {
		icon: 'ti ti-window-maximize',
		text: i18n.ts.openInWindow,
		action: () => {
			os.pageWindow(path);
		},
	}], ev);
}
</script>

<style lang="scss" module>
.root {
	height: 100dvh;
	// home-screen app runs with viewport-fit=cover: keep the header clear of the status bar
	padding-top: env(safe-area-inset-top, 0px);
	box-sizing: border-box;
	overflow: clip;
	contain: strict;
	display: flex;
	flex-direction: column;
	background: var(--MI_THEME-bg);
}

.nonTitlebarArea {
	display: flex;
	flex: 1;
	min-height: 0;
}

.sidebar {
	position: relative;
	z-index: 1;
}

.contents {
	display: flex;
	flex-direction: column;
	flex: 1;
	height: 100%;
	min-width: 0;

	&.withSidebarAndTitlebar {
		background: var(--MI_THEME-bg);
		border-radius: 12px 0 0 0;
		overflow: clip;
	}
}

.content {
	flex: 1;
	min-height: 0;
	display: flex;
	flex-direction: column;
	// Focus lands here only programmatically (tabindex=-1); the page inside has its own focus rings.
	outline: none;
}

.contentInner {
	flex: 1;
	min-height: 0;
}

.statusbars {
	position: sticky;
	top: 0;
	left: 0;
}

.widgets {
	flex: none;
	width: clamp(280px, 23vw, 340px);
}
</style>
