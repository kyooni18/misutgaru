<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<component
	:is="to ? 'div' : 'button'"
	:class="[
		$style.root,
		{
			[$style.inline]: inline,
			'_button': !to,
		},
	]"
>
	<component
		:is="to ? (external ? 'a' : 'MkA') : 'div'"
		:class="[$style.main, { [$style.active]: active }]"
		class="_button"
		v-bind="to ? (external ? { href: to, target: '_blank' } : { to, behavior }) : {}"
	>
		<span :class="$style.icon"><slot name="icon"></slot></span>
		<div :class="$style.headerText">
			<div>
				<MkCondensedLine :minScale="2 / 3"><slot></slot></MkCondensedLine>
			</div>
		</div>
		<span :class="$style.suffix">
			<span :class="$style.suffixText"><slot name="suffix"></slot></span>
			<i :class="to && external ? 'ti ti-external-link' : 'ti ti-chevron-right'"></i>
		</span>
	</component>
</component>
</template>

<script lang="ts" setup>
defineProps<{
	to?: string;
	active?: boolean;
	external?: boolean;
	behavior?: null | 'window' | 'browser';
	inline?: boolean;
}>();
</script>

<style lang="scss" module>
.root {
	display: block;
	width: 100%;

	&.inline {
		display: inline-block;
		width: auto;
	}
}

.main {
	display: flex;
	align-items: center;
	width: 100%;
	box-sizing: border-box;
	padding: 10px 14px;
	background: var(--MI_THEME-folderHeaderBg);
	border-radius: 0;
	font-size: var(--meta);

	&:hover {
		text-decoration: none;
		background: var(--MI_THEME-folderHeaderHoverBg);
	}

	&.active {
		color: var(--barley);
		background: var(--MI_THEME-folderHeaderHoverBg);
	}
}

.icon {
	margin-right: 0.75em;
	flex-shrink: 0;
	text-align: center;
	color: var(--ink-2);

	&:empty {
		display: none;

		& + .headerText {
			padding-left: 4px;
		}
	}
}

.headerText {
	white-space: nowrap;
	text-overflow: ellipsis;
	text-align: start;
	overflow: hidden;
	padding-right: 12px;
}

.suffix {
	margin-left: auto;
	opacity: 0.7;
	white-space: nowrap;

	> .suffixText:not(:empty) {
		margin-right: 0.75em;
	}
}
.root .main { min-height: 44px; border-bottom: 1px solid var(--rule); background: var(--paper); }
.root .main.active { font-weight: 700; background: var(--paper-2); border-inline-start: 2px solid var(--rule-strong); }
</style>
