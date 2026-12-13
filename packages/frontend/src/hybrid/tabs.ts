/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { tabsView } from '../components/MkTabs.mun';
import { defineMunIsland } from './mun-island.js';

export interface TabsInputs extends Record<string, unknown> {
	readonly items: readonly Readonly<{
		id: string;
		index: number;
		title: string;
		icon?: string;
		compact: boolean;
		selected: boolean;
		action: boolean;
	}>[];
	readonly label?: string;
	readonly blur?: boolean;
	readonly centered: boolean;
	readonly upper: boolean;
	readonly segmented: boolean;
	/** The in-app animation setting; Mün itself honors OS reduced motion. */
	readonly animation: boolean;
}

export interface TabsServices {
	select(index: number, event: PointerEvent): void;
	tooltip(title: string): (element: HTMLElement | null) => void;
}

// Keep the chosen destination visible without scrolling its enclosing feed.
function observeStrip() {
	let resize: ResizeObserver | undefined;
	let changes: MutationObserver | undefined;
	return (strip: HTMLElement | null) => {
		resize?.disconnect();
		changes?.disconnect();
		if (!strip) return;

		const reveal = () => {
			// Mün may attach the ref before the row exists. Observe it after
			// insertion too, so loading icon fonts cannot push a tab offscreen.
			if (strip.firstElementChild) resize?.observe(strip.firstElementChild);
			const item = strip.querySelector<HTMLElement>('[aria-pressed="true"]');
			if (!item || strip.contains(window.document.activeElement) && window.document.activeElement !== item) return;
			const viewport = strip.getBoundingClientRect();
			const rect = item.getBoundingClientRect();
			const offset = rect.left < viewport.left ? rect.left - viewport.left : Math.max(0, rect.right - viewport.right);
			if (offset) strip.scrollLeft += offset;
		};
		resize = new ResizeObserver(reveal);
		resize.observe(strip);
		changes = new MutationObserver(reveal);
		changes.observe(strip, { subtree: true, childList: true, attributeFilter: ['aria-pressed'] });
	};
}

function navigate(event: KeyboardEvent) {
	if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
	const strip = event.currentTarget as HTMLElement;
	const buttons = Array.from(strip.querySelectorAll('button'));
	const index = buttons.indexOf(event.target as HTMLButtonElement);
	if (index < 0) return;
	const step = getComputedStyle(strip).direction === 'rtl' ? -1 : 1;
	const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
		event.key === 'ArrowLeft' ? index - step : event.key === 'ArrowRight' ? index + step : null;
	if (next == null) return;
	event.preventDefault();
	event.stopPropagation();
	buttons[(next + buttons.length) % buttons.length].focus();
}

function scroll(event: WheelEvent) {
	if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
	const strip = event.currentTarget as HTMLElement;
	const before = strip.scrollLeft;
	strip.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1);
	if (before !== strip.scrollLeft) {
		event.preventDefault();
		event.stopPropagation();
	}
}

export interface StripServices extends TabsServices {
	observe: typeof observeStrip;
	navigate: typeof navigate;
	scroll: typeof scroll;
}

export function stripServices(services: TabsServices): StripServices {
	// Each mounted strip owns its own cleanup. A header transition can mount
	// the next strip before Mün detaches the outgoing one.
	return { ...services, observe: observeStrip, navigate, scroll };
}

function render(view: typeof tabsView) {
	return (inputs: TabsInputs, { services }: { services: TabsServices }) => view(inputs, stripServices(services));
}

export const tabs = defineMunIsland<TabsInputs, TabsServices>(render(tabsView));
if (import.meta.hot) import.meta.hot.accept('../components/MkTabs.mun', module => {
	if (module) tabs.replaceRender(render(module.tabsView));
});
