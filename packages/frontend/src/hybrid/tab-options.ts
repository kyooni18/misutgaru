/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { Tab } from '@/components/global/MkPageHeader.tabs.vue';
import type { TabsInputs } from './tabs.js';
import { attachTooltip } from '@/directives/tooltip.js';
import { prefer } from '@/preferences.js';

export function tabOptions(props: {
	tabs: readonly Tab[];
	tab?: string;
	compact: boolean;
	blur?: boolean;
	centered: boolean;
	upper: boolean;
	segmented: boolean;
	label?: string;
}): TabsInputs {
	return Object.freeze({
		items: Object.freeze(props.tabs.map((item, index) => Object.freeze({
			id: item.key ? 'tab-' + item.key : 'action-' + index,
			index,
			title: item.title,
			icon: item.icon,
			selected: !!item.key && item.key === props.tab,
			action: !item.key,
			compact: props.compact || !!item.iconOnly,
		}))),
		label: props.label,
		blur: props.blur,
		centered: props.centered,
		upper: props.upper,
		segmented: props.segmented,
		animation: prefer.s.animation,
	});
}

export function tabTooltip(title: string) {
	let dispose: (() => void) | undefined;
	return (element: HTMLElement | null) => {
		dispose?.();
		dispose = element ? attachTooltip(element, title, { noDelay: true }) : undefined;
	};
}

export function activateTab(item: Tab, event: PointerEvent, select: (key: string) => void) {
	if (item.onClick) {
		event.preventDefault();
		event.stopPropagation();
		item.onClick(event);
	}
	if (item.key) select(item.key);
}
