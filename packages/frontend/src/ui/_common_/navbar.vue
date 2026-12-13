<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="[$style.root, { [$style.iconOnly]: iconOnly, [blurStyles.drawerPanel]: props.asDrawer }]">
	<MunIsland v-if="props.asDrawer" :class="[blurStyles.edge, blurStyles.drawer]" :load="loadBlur" :inputs="blurInputs" @error="reportBlurError"/>
	<!-- D3: fixed head / scrolling list / fixed foot, so the foot never covers the list. -->
	<nav :class="$style.body" :aria-label="i18n.ts.navbar">
		<div :class="$style.head">
			<MunIsland :class="$style.scrollBlur" :load="loadBlur" :inputs="topBlurInputs" @error="reportBlurError"/>
			<div :class="$style.identity">
				<button v-tooltip.noDelay.right="instance.name ?? i18n.ts.instance" class="_button" :class="$style.instance" :aria-label="instance.name ?? i18n.ts.instance" @click="openInstanceMenu">
					<img :src="instance.iconUrl || '/favicon.ico'" alt="" :class="$style.instanceIcon" style="view-transition-name: navbar-serverIcon;"/>
				</button>
				<template v-if="!iconOnly">
					<button v-tooltip.noDelay.right="i18n.ts.realtimeMode" class="_button" :class="[$style.headButton, $style.realtimeMode, store.r.realtimeMode.value ? $style.on : null]" :aria-label="i18n.ts.realtimeMode" :aria-pressed="store.r.realtimeMode.value" @click="toggleRealtimeMode">
						<i v-if="store.r.realtimeMode.value" class="ti ti-bolt ti-fw"></i>
						<i v-else class="ti ti-bolt-off ti-fw"></i>
					</button>
					<button v-if="showWidgetButton" v-tooltip.noDelay.right="i18n.ts.widgets" class="_button" :class="$style.headButton" :aria-label="i18n.ts.widgets" @click="() => emit('widgetButtonClick')">
						<i class="ti ti-apps ti-fw"></i>
					</button>
				</template>
			</div>
			<button v-tooltip.noDelay.right="i18n.ts.note" class="_button" :class="[$style.post]" :aria-label="i18n.ts.note" data-testid="open-post-form" @click="() => { os.post(); }">
				<i class="ti ti-pencil ti-fw" :class="$style.postIcon"></i><span :class="$style.postText" aria-hidden="true">{{ i18n.ts.note }}</span>
			</button>
		</div>
		<div :class="$style.list">
			<div ref="middleEl" :class="$style.middle">
				<span :class="[$style.activePill, { [$style.activePillShown]: pill.shown, [$style.activePillAnimated]: pill.animated }]" :style="{ transform: `translateY(${pill.top}px)`, height: `${pill.height}px`, '--pillHeight': `${pill.height}px` }" aria-hidden="true"></span>
				<MkA v-tooltip.noDelay.right="i18n.ts.timeline" :class="$style.item" :activeClass="$style.active" to="/" exact>
					<i :class="$style.itemIcon" class="ti ti-home ti-fw" style="view-transition-name: navbar-homeIcon;"></i><span :class="$style.itemText">{{ i18n.ts.timeline }}</span>
				</MkA>
				<template v-for="item in prefer.r.menu.value">
					<div v-if="item === '-'" :class="$style.divider"></div>
					<component
						:is="navbarItemDef[item].to ? 'MkA' : 'button'"
						v-else-if="navbarItemDef[item] && (navbarItemDef[item].show == null || navbarItemDef[item].show.value !== false)"
						v-tooltip.noDelay.right="navbarItemDef[item].title"
						class="_button"
						:class="[$style.item]"
						:activeClass="$style.active"
						:to="navbarItemDef[item].to"
						v-on="navbarItemDef[item].action ? { click: navbarItemDef[item].action } : {}"
					>
						<i class="ti-fw" :class="[$style.itemIcon, navbarItemDef[item].icon]" :style="{ viewTransitionName: 'navbar-item-' + item }"></i><span :class="$style.itemText">{{ navbarItemDef[item].title }}</span>
						<span v-if="navbarItemDef[item].indicated" :class="$style.itemIndicator" class="_blink">
							<span v-if="navbarItemDef[item].indicateValue" class="_indicateCounter" :class="$style.itemIndicateValueIcon">{{ navbarItemDef[item].indicateValue }}</span>
							<i v-else class="_indicatorCircle"></i>
						</span>
					</component>
				</template>
				<template v-if="$i != null && ($i.isAdmin || $i.isModerator)">
					<div :class="$style.divider"></div>
					<MkA v-tooltip.noDelay.right="i18n.ts.controlPanel" :class="$style.item" :activeClass="$style.active" to="/admin">
						<i :class="$style.itemIcon" class="ti ti-dashboard ti-fw" style="view-transition-name: navbar-controlPanel;"></i><span :class="$style.itemText">{{ i18n.ts.controlPanel }}</span>
					</MkA>
				</template>
				<template v-if="iconOnly">
					<div :class="$style.divider"></div>
					<button v-if="showWidgetButton" v-tooltip.noDelay.right="i18n.ts.widgets" class="_button" :class="$style.item" @click="() => emit('widgetButtonClick')">
						<i :class="$style.itemIcon" class="ti ti-apps ti-fw"></i><span :class="$style.itemText">{{ i18n.ts.widgets }}</span>
					</button>
					<button v-tooltip.noDelay.right="i18n.ts.realtimeMode" class="_button" :class="[$style.item, store.r.realtimeMode.value ? $style.on : null]" :aria-pressed="store.r.realtimeMode.value" @click="toggleRealtimeMode">
						<i v-if="store.r.realtimeMode.value" :class="$style.itemIcon" class="ti ti-bolt ti-fw"></i>
						<i v-else :class="$style.itemIcon" class="ti ti-bolt-off ti-fw"></i>
						<span :class="$style.itemText">{{ i18n.ts.realtimeMode }}</span>
					</button>
				</template>
			</div>
		</div>
		<div :class="$style.foot">
			<MunIsland :class="$style.scrollBlur" :load="loadBlur" :inputs="bottomBlurInputs" @error="reportBlurError"/>
			<button v-tooltip.noDelay.right="i18n.ts.more" class="_button" :class="$style.item" @click="more">
				<i :class="$style.itemIcon" class="ti ti-grid-dots ti-fw" style="view-transition-name: navbar-more;"></i><span :class="$style.itemText">{{ i18n.ts.more }}</span>
				<span v-if="otherMenuItemIndicated" :class="$style.itemIndicator" class="_blink"><i class="_indicatorCircle"></i></span>
			</button>
			<MkA v-tooltip.noDelay.right="i18n.ts.settings" :class="$style.item" :activeClass="$style.active" to="/settings">
				<i :class="$style.itemIcon" class="ti ti-settings ti-fw" style="view-transition-name: navbar-settings;"></i><span :class="$style.itemText">{{ i18n.ts.settings }}</span>
			</MkA>
			<div :class="$style.accountRow">
				<button v-if="$i != null" v-tooltip.noDelay.right="`${i18n.ts.account}: @${$i.username}`" class="_button" :class="[$style.account]" :aria-label="`${i18n.ts.account}: @${$i.username}`" @click="openAccountMenu">
					<MkAvatar :user="$i" :class="$style.avatar" style="view-transition-name: navbar-avatar;"/><MkAcct class="_nowrap" :class="$style.acct" :user="$i"/>
				</button>
				<template v-if="showFootControls">
					<button v-if="!iconOnly" v-tooltip.noDelay.right="i18n.ts.editNavbar" class="_button" :class="$style.footButton" :aria-label="i18n.ts.editNavbar" @click="menuEdit">
						<i class="ti ti-adjustments ti-fw"></i>
					</button>
					<button v-if="!props.asDrawer" v-tooltip.noDelay.right="iconOnly ? i18n.ts.expandNavbar : i18n.ts.collapseNavbar" class="_button" :class="$style.footButton" :aria-label="iconOnly ? i18n.ts.expandNavbar : i18n.ts.collapseNavbar" :aria-expanded="!iconOnly" @click="toggleIconOnly">
						<i v-if="iconOnly" class="ti ti-arrow-bar-right ti-fw"></i>
						<i v-else class="ti ti-arrow-bar-left ti-fw"></i>
					</button>
				</template>
			</div>
		</div>
	</nav>
</div>
</template>

<script lang="ts" setup>
import MunIsland from '@/components/MunIsland.vue';
import blurStyles from './navbar.blur.module.css';
const blurInputs = computed(() => Object.freeze({ drawer: props.asDrawer ?? false, animated: prefer.s.animation }));
const topBlurInputs = Object.freeze({ edge: 'top' as const });
const bottomBlurInputs = Object.freeze({ edge: 'bottom' as const });
const loadBlur = () => import('@/hybrid/navbar-blur.js').then(module => module.navbarBlur);
const reportBlurError = (error: unknown) => console.error('Navbar blur failed', error);
import { computed, nextTick, onMounted, onUnmounted, reactive, useCssModule, useTemplateRef, watch } from 'vue';
import { openInstanceMenu } from './common.js';
import * as os from '@/os.js';
import { navbarItemDef } from '@/navbar.js';
import { store } from '@/store.js';
import { i18n } from '@/i18n.js';
import { instance } from '@/instance.js';
import { getHTMLElementOrNull } from '@/utility/get-dom-node-or-null.js';
import { useRouter } from '@/router.js';
import { prefer } from '@/preferences.js';
import { getAccountMenu } from '@/accounts.js';
import { $i } from '@/i.js';
import { shellTier } from '@/utility/shell-tier.js';

const router = useRouter();

const props = defineProps<{
	showWidgetButton?: boolean;
	asDrawer?: boolean;
}>();

const emit = defineEmits<{
	(ev: 'widgetButtonClick'): void;
}>();

// The rail is forced below the sidebar tier; the shell tier module decides that (D6).
const forceIconOnly = computed(() => !props.asDrawer && shellTier.value !== 'sidebar');
const iconOnly = computed(() => {
	return !props.asDrawer && (forceIconOnly.value || (store.r.menuDisplay.value === 'sideIcon'));
});

// Navbar editing and the collapse control live in the foot instead of the old edge tabs (N4).
const showFootControls = computed(() => prefer.r.showNavbarSubButtons.value && !forceIconOnly.value);

const otherMenuItemIndicated = computed(() => {
	for (const def in navbarItemDef) {
		if (prefer.r.menu.value.includes(def)) continue;
		if (navbarItemDef[def].indicated) return true;
	}
	return false;
});

// A single pill slides between items instead of each item lighting up on its own.
const middleEl = useTemplateRef('middleEl');
const pill = reactive({ top: 0, height: 0, shown: false, animated: false });

function updatePill() {
	const container = middleEl.value;
	const active = container?.querySelector<HTMLElement>(`.${CSS.escape(activeClass)}`);
	if (container == null || active == null) {
		pill.shown = false;
		return;
	}
	pill.top = active.offsetTop;
	pill.height = active.offsetHeight;
	// Only glide once the pill is already on screen, so the first placement doesn't sweep in from the top.
	if (pill.shown) pill.animated = true;
	pill.shown = true;
}

const activeClass = useCssModule().active;
const pillObserver = new ResizeObserver(() => updatePill());

onMounted(() => {
	if (middleEl.value) pillObserver.observe(middleEl.value);
	updatePill();
});

onUnmounted(() => {
	pillObserver.disconnect();
});

router.useListener('change', () => nextTick(updatePill));
watch([iconOnly, prefer.r.menu], () => nextTick(updatePill));

function toggleIconOnly() {
	if (window.document.startViewTransition && prefer.s.animation) {
		window.document.startViewTransition(() => {
			store.set('menuDisplay', iconOnly.value ? 'sideFull' : 'sideIcon');
		});
	} else {
		store.set('menuDisplay', iconOnly.value ? 'sideFull' : 'sideIcon');
	}
}

function toggleRealtimeMode(ev: PointerEvent) {
	os.popupMenu([{
		type: 'label',
		text: i18n.ts.realtimeMode,
	}, {
		text: store.s.realtimeMode ? i18n.ts.turnItOff : i18n.ts.turnItOn,
		icon: store.s.realtimeMode ? 'ti ti-bolt-off' : 'ti ti-bolt',
		action: () => {
			store.set('realtimeMode', !store.s.realtimeMode);
			window.location.reload();
		},
	}], ev.currentTarget ?? ev.target);
}

async function openAccountMenu(ev: PointerEvent) {
	const menuItems = await getAccountMenu({
		withExtraOperation: true,
	});

	os.popupMenu(menuItems, ev.currentTarget ?? ev.target);
}

async function more(ev: PointerEvent) {
	const target = getHTMLElementOrNull(ev.currentTarget ?? ev.target);
	if (!target) return;
	const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkLaunchPad.vue').then(x => x.default), {
		anchorElement: target,
	}, {
		closed: () => dispose(),
	});
}

function menuEdit() {
	router.push('/settings/navbar');
}
</script>

<style lang="scss" module>
.scrollBlur { position: absolute; inset: 0; z-index: -1; pointer-events: none; }

.root {
	position: relative;
	isolation: isolate;
	--nav-width: calc(250px + var(--navbar-safe-left, 0px));
	--nav-icon-only-width: calc(80px + var(--navbar-safe-left, 0px));

	flex: 0 0 var(--nav-width);
	width: var(--nav-width);
	box-sizing: border-box;
}

// D3: three rows. Only the middle row scrolls, so the head and foot can
// never cover list items, whatever the window height.
.body {
	position: relative;
	display: grid;
	grid-template-rows: auto minmax(0, 1fr) auto;
	width: var(--nav-width);
	height: 100%;
	box-sizing: border-box;
	background: var(--MI_THEME-navBg);
	contain: strict;
	padding-left: var(--navbar-safe-left, 0px);
}

.head {
	position: relative;
	z-index: 1;
	padding-top: var(--navbar-safe-top, 0px);
}

.list {
	position: relative;
	min-height: 0;
	overflow: auto;
	overflow-x: clip;
	overscroll-behavior: contain;
	direction: rtl; /* スクロールバーを左に表示したいため */
}

.middle {
	position: relative;
	direction: ltr;
	padding: 4px 0;
}

.foot {
	position: relative;
	z-index: 1;
	padding-top: 4px;
	padding-bottom: var(--navbar-safe-bottom, 0px);
	border-top: solid 0.5px var(--MI_THEME-divider);
}

.accountRow {
	display: flex;
	align-items: center;
}

.footButton {
	flex-shrink: 0;
	display: grid;
	place-items: center;
	width: 40px;
	height: 40px;
	border-radius: 999px;
	color: var(--MI_THEME-navFg);
	opacity: 0.8;

	&:hover {
		opacity: 1;
		color: var(--MI_THEME-fgHighlighted);
		background: color-mix(in srgb, var(--MI_THEME-fg) 5%, transparent);
	}

	&:focus-visible {
		outline: 2px solid var(--MI_THEME-focus);
		outline-offset: -2px;
	}
}

.activePill {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	margin: 0 auto;
	border-radius: 999px;
	background: color-mix(in srgb, var(--MI_THEME-navFg) 8%, transparent);
	opacity: 0;
	pointer-events: none;
	transition: opacity var(--MI-dur) var(--MI-easeOut);

	&.activePillShown {
		opacity: 1;
	}

	&.activePillAnimated {
		transition:
			opacity var(--MI-dur) var(--MI-easeOut),
			transform var(--MI-dur) var(--MI-easeOut),
			height var(--MI-dur) var(--MI-easeOut);
	}

	@media (prefers-reduced-motion: reduce) {
		&.activePillAnimated {
			transition: opacity var(--MI-dur) var(--MI-easeOut);
		}
	}
}

.instance {
	&:focus-visible {
		outline: none;

		> .instanceIcon {
			outline: 2px solid var(--MI_THEME-focus);
			outline-offset: 2px;
		}
	}
}

.realtimeMode.on, .item.on {
	color: var(--barley);
}

.item {
	&:hover {
		text-decoration: none;
	}

	&:focus-visible {
		outline: none;

		&::before {
			outline: 2px solid var(--MI_THEME-focus);
			outline-offset: -2px;
		}
	}

	&::before {
		content: "";
		display: block;
		margin: auto;
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: color-mix(in srgb, var(--MI_THEME-fg) 5%, transparent);
		opacity: 0;
		transition: opacity var(--MI-durFast) var(--MI-easeOut), transform var(--MI-dur) var(--MI-easeOut);
	}

	&:hover, &.active, &:focus-visible {
		color: var(--MI_THEME-fgHighlighted);
	}

	&:hover:not(.active), &:focus-visible {
		&::before {
			opacity: 1;
			transform: none;
		}
	}

	// The sliding pill only lives in the list; foot items mark themselves.
	.foot &.active::before {
		opacity: 1;
		transform: none;
		background: color-mix(in srgb, var(--MI_THEME-navFg) 8%, transparent);
	}
}

.post {
	position: relative;
	display: block;
	width: 100%;

	&::before {
		content: "";
		display: block;
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		margin: auto;
		background: var(--MI_THEME-accent);
		transition: filter var(--MI-dur) var(--MI-easeOut);
	}

	&:focus-visible {
		outline: none;

		&::before {
			outline: 2px solid var(--MI_THEME-fgOnAccent);
			outline-offset: -4px;
		}
	}

	&:hover::before {
		filter: brightness(1.08);
	}
}

.postIcon {
	position: relative;
	color: var(--MI_THEME-fgOnAccent);
}

.account {
	position: relative;
	overflow: clip;

	&:focus-visible {
		outline: none;

		> .avatar {
		}
	}
}

.itemIndicator {
	position: absolute;
	color: var(--MI_THEME-navIndicator);
	font-size: var(--meta);

	&:has(.itemIndicateValueIcon) {
		animation: none;
		left: auto;
		font-size: var(--meta);
	}
}

// Full sidebar
.root:not(.iconOnly) {
	.identity {
		display: flex;
		align-items: center;
		height: 64px;
		padding: 0 12px 0 22px;
	}

	.instance {
		margin-right: auto;
	}

	.instanceIcon {
		display: block;
		width: 38px;
		aspect-ratio: 1;
		border-radius: 0;
	}

	.headButton {
		width: 40px;
		height: 40px;
		flex-shrink: 0;
		border-radius: 999px;

		&:hover {
			background: color-mix(in srgb, var(--MI_THEME-fg) 5%, transparent);
		}

		&:focus-visible {
			outline: 2px solid var(--MI_THEME-focus);
			outline-offset: -2px;
		}
	}

	.post {
		height: 44px;
		margin-bottom: 12px;
		color: var(--MI_THEME-fgOnAccent);
		font-weight: 700;
		text-align: left;

		&::before {
			width: calc(100% - 24px);
			border-radius: 999px;
		}
	}

	.postIcon {
		margin-left: 30px;
		margin-right: 8px;
		width: 32px;
	}

	.postText {
		position: relative;
	}

	.account {
		display: flex;
		align-items: center;
		flex: 1;
		min-width: 0;
		padding: 14px 0 14px 30px;
		text-align: left;
		box-sizing: border-box;
	}

	.accountRow {
		padding-right: 8px;
	}

	.avatar {
		display: block;
		flex-shrink: 0;
		position: relative;
		width: 32px;
		aspect-ratio: 1;
		margin-right: 8px;
	}

	.acct {
		display: block;
		flex-shrink: 1;
		padding-right: 8px;
	}

	.divider {
		margin: 12px 24px;
		border-top: solid 1px var(--MI-hairline);
	}

	.item {
		position: relative;
		display: block;
		padding-left: 30px;
		line-height: 2.75rem;
		font-weight: 400;
		text-overflow: ellipsis;
		overflow: hidden;
		white-space: nowrap;
		width: 100%;
		text-align: left;
		box-sizing: border-box;
		color: var(--MI_THEME-navFg);

		&:hover {
			color: light-dark(hsl(from var(--MI_THEME-navFg) h s calc(l - 17)), hsl(from var(--MI_THEME-navFg) h s calc(l + 17)));
		}

		&.active {
			color: var(--MI_THEME-navActive);
		}

		&::before {
			width: calc(100% - 24px);
			border-radius: 0;
			transform: scale(0.96);
		}

		&:active > .itemIcon {
			transform: scale(0.88);
		}
	}

	.activePill {
		width: calc(100% - 24px);
		border-radius: 0;
	}

	.itemIcon {
		position: relative;
		width: 32px;
		margin-right: 8px;
		display: inline-block;
		transition: transform var(--MI-durFast) var(--MI-easeOut);
	}

	.itemIndicator {
		top: 0;
		left: 20px;

		&:has(.itemIndicateValueIcon) {
			right: 40px;
		}
	}

	.itemText {
		position: relative;
		font-size: var(--meta);
	}
}

// Rail: icons with short labels under them (NAV-02).
.root.iconOnly {
	flex: 0 0 var(--nav-icon-only-width);
	width: var(--nav-icon-only-width);

	.body {
		width: var(--nav-icon-only-width);
	}

	.identity {
		padding: 14px 0 10px;
	}

	.instance {
		display: block;
		text-align: center;
		width: 100%;
	}

	.instanceIcon {
		display: inline-block;
		width: 30px;
		aspect-ratio: 1;
		border-radius: 0;
	}

	.post {
		height: 56px;
		margin-bottom: 6px;
		text-align: center;

		&::before {
			width: 52px;
			aspect-ratio: 1/1;
			border-radius: 100%;
		}

		&:hover::before {
			filter: none;
			background: hsl(from var(--MI_THEME-accent) h s calc(l + 10));
		}
	}

	.postText {
		display: none;
	}

	.accountRow {
		flex-direction: column;
	}

	.account {
		display: block;
		text-align: center;
		padding: 10px 0;
		width: 100%;
	}

	.avatar {
		display: inline-block;
		width: 36px;
		aspect-ratio: 1;
	}

	.acct {
		display: none;
	}

	.footButton {
		margin-bottom: 6px;
	}

	.divider {
		margin: 6px auto;
		width: calc(100% - 32px);
		border-top: solid 0.5px var(--MI_THEME-divider);
	}

	.item {
		display: block;
		position: relative;
		padding: 8px 4px;
		width: 100%;
		box-sizing: border-box;
		text-align: center;
		color: var(--MI_THEME-navFg);

		&::before {
			width: calc(100% - 16px);
			border-radius: 0;
			transform: scale(0.9);
		}

		&:hover, &.active, &:focus-visible {
			> .itemIcon {
				opacity: 1;
			}
		}

		&:active > .itemIcon {
			transform: scale(0.86);
		}
	}

	.activePill {
		width: calc(100% - 16px);
		border-radius: 0;
	}

	.itemIcon {
		display: block;
		margin: 0 auto;
		font-size: var(--body);
		opacity: 0.75;
		transition: opacity var(--MI-durFast) var(--MI-easeOut), transform var(--MI-durFast) var(--MI-easeOut);
	}

	.itemText {
		display: block;
		position: relative;
		margin-top: 3px;
		font-size: var(--meta);
		line-height: 1.2;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.itemIndicator {
		top: 4px;
		left: 26px;

		&:has(.itemIndicateValueIcon) {
			top: 2px;
			right: 8px;
		}
	}
}
.scrollBlur { display: none; }
.root .item.active {
	background: var(--paper-2);
	outline: 1px solid var(--rule-strong);
	outline-offset: -1px;
	font-weight: 700;
}
</style>
