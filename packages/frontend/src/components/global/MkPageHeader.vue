<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MunIsland v-if="show" :load="load" :inputs="inputs" :services="services" @error="report"/>
</template>

<script lang="ts">
import type { PageHeaderItem } from '@/types/page-header.js';
import type { PageMetadata } from '@/page.js';
import type { Tab } from './MkPageHeader.tabs.vue';

export type PageHeaderProps = {
	overridePageMetadata?: PageMetadata;
	feed?: import('@/hybrid/page-header.js').FeedHeader;
	tabs?: Tab[];
	tab?: string;
	actions?: PageHeaderItem[] | null;
	thin?: boolean;
	hideTitle?: boolean;
	canOmitTitle?: boolean;
	displayMyAvatar?: boolean;
};
</script>

<script lang="ts" setup>
import { ref, inject, computed } from 'vue';
import MunIsland from '@/components/MunIsland.vue';
import { activateTab, tabOptions, tabTooltip } from '@/hybrid/tab-options.js';
import { identityServices, noteSettings } from '@/utility/identity-services.js';
import type { PageHeaderInputs, PageHeaderServices, HeaderUser } from '@/hybrid/page-header.js';
import type { entities } from 'misskey-js';
import { mobileSection } from '@/utility/mobile-section.js';
import { prefer } from '@/preferences.js';
import { i18n } from '@/i18n.js';
import { navbarItemDef } from '@/navbar.js';
import { scrollToTop } from '@@/js/scroll.js';
import { getAccountMenu } from '@/accounts.js';
import { $i } from '@/i.js';
import { DI } from '@/di.js';
import * as os from '@/os.js';

const props = withDefaults(defineProps<PageHeaderProps>(), {
	tabs: () => ([] as Tab[]),
});

const emit = defineEmits<{
	(ev: 'update:tab', key: string): void;
}>();

const injectedPageMetadata = inject(DI.pageMetadata, ref(null));
const pageMetadata = computed(() => props.overridePageMetadata ?? injectedPageMetadata.value);

const omit = inject('shouldOmitHeaderTitle', false);
// A page may drop its name only when a feed identity names the place instead
// (NAV-01): tabs name a section of a place, never the place itself.
const hideTitle = computed(() => omit || props.hideTitle || (props.canOmitTitle && props.tabs.length > 0 && props.feed != null));
const thin_ = props.thin || inject('shouldHeaderThin', false);

const hasTabs = computed(() => props.tabs.length > 0);
const shell = inject(DI.mobileShell, null);
// Detached page windows retain the header controls when the main dock is absent.
const mobileNav = computed(() => shell != null && shell.isMobile.value && !thin_ && $i != null);
const compactTimelineBar = computed(() => mobileNav.value && !!props.displayMyAvatar);

const menuIndicated = computed(() => {
	for (const def in navbarItemDef) {
		if (def === 'notifications') continue;
		if (navbarItemDef[def].indicated) return true;
	}
	return false;
});
const hasActions = computed(() => props.actions && props.actions.length > 0);
const show = computed(() => {
	return mobileNav.value || !hideTitle.value || hasTabs.value || hasActions.value;
});

function top(event: Event) {
	// The tab strip scrolls horizontally. Start above it to find the page scroller.
	const el = event.currentTarget instanceof Element ? event.currentTarget.closest('header') : null;
	if (el instanceof HTMLElement) {
		scrollToTop(el, { behavior: prefer.s.animation && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
	}
}

function snapshot(user?: entities.User | null): HeaderUser | null {
	if (!user) return null;
	const { id, host, username, name, avatarUrl, isCat, emojis, avatarDecorations } = user;
	return Object.freeze({
		id, host, username, name, avatarUrl, isCat,
		emojis: Object.freeze({ ...emojis }),
		avatarDecorations: Object.freeze((avatarDecorations ?? []).map(item => Object.freeze({ ...item }))),
	});
}

const services = Object.freeze<PageHeaderServices>({
	...identityServices,
	top,
	async account(event) {
		const anchor = event.currentTarget ?? event.target;
		const items = await getAccountMenu({ withExtraOperation: true });
		os.popupMenu(items, anchor);
	},
	drawer: () => shell?.openDrawer(),
	section(section) {
		mobileSection.value = section;
	},
	tooltip: tabTooltip,
	select(index, event) {
		const item = props.tabs[index];
		if (!item) return;
		if (!compactTimelineBar.value || item.key === props.tab) top(event);
		activateTab(item, event, key => emit('update:tab', key));
	},
});

const inputs = computed<PageHeaderInputs>(() => {
	const meta = pageMetadata.value;
	const status = meta?.avatar?.onlineStatus ?? 'unknown';
	const label = status === 'online' ? i18n.ts.online
		: status === 'active' ? i18n.ts.active
		: status === 'offline' ? i18n.ts.offline
		: i18n.ts.unknown;
	const compact = compactTimelineBar.value;
	return Object.freeze({
		feed: props.feed,
		docked: !!shell?.timelineDock?.value && !!props.feed,
		title: meta?.title ?? '',
		subtitle: meta?.subtitle,
		icon: meta?.icon,
		user: snapshot(meta?.userName),
		avatar: snapshot(meta?.avatar),
		account: props.displayMyAvatar && !thin_ && !mobileNav.value ? snapshot($i) : null,
		status: Object.freeze({ status, label }),
		settings: noteSettings.value,
		blur: prefer.s.useBlurEffect,
		hideTitle: !!hideTitle.value || !meta,
		thin: thin_,
		mobile: mobileNav.value,
		compact,
		section: compact ? mobileSection.value : 'timeline',
		indicated: menuIndicated.value,
		unread: !!$i?.hasUnreadNotification,
		text: Object.freeze({
			filter: i18n.ts.filter, timeline: i18n.ts.timeline, menu: i18n.ts.menu, account: i18n.ts.account,
			notifications: i18n.ts.notifications, widgets: i18n.ts.widgets, unread: i18n.ts.unread,
		}),
		tabs: tabOptions({
			tabs: props.tabs, tab: props.tab, compact: compact && !props.feed, centered: !compact && !props.feed,
			upper: false, segmented: false, label: compact || props.feed ? i18n.ts.timeline : undefined,
		}),
		actions: Object.freeze((props.actions ?? []).map((action, key) => Object.freeze({
			key, text: action.text ?? i18n.ts.options, icon: action.icon, highlighted: action.highlighted,
			handler: (event: PointerEvent) => action.handler(event),
		}))),
	});
});

const load = () => import('@/hybrid/page-header.js').then(m => m.pageHeader);
const report = (error: unknown) => console.error('Page header failed', error);
</script>
