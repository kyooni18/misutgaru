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
}

export interface TabsServices {
	select(index: number, event: PointerEvent): void;
	tooltip(title: string): (element: HTMLElement | null) => void;
}

// Keep the chosen destination visible without scrolling its enclosing feed.
export function observeStrip() {
	let resize: ResizeObserver | undefined;
	let changes: MutationObserver | undefined;
	return (strip: HTMLElement | null) => {
		resize?.disconnect();
		changes?.disconnect();
		if (!strip) return;

		const reveal = () => {
			const item = strip.querySelector<HTMLElement>('[aria-pressed="true"]');
			if (!item || strip.contains(window.document.activeElement) && window.document.activeElement !== item) return;
			const viewport = strip.getBoundingClientRect();
			const rect = item.getBoundingClientRect();
			const offset = rect.left < viewport.left ? rect.left - viewport.left : Math.max(0, rect.right - viewport.right);
			if (offset) strip.scrollLeft += offset;
		};
		resize = new ResizeObserver(reveal);
		resize.observe(strip);
		if (strip.firstElementChild) resize.observe(strip.firstElementChild);
		changes = new MutationObserver(reveal);
		changes.observe(strip, { subtree: true, childList: true, attributeFilter: ['aria-pressed'] });
	};
}

export function navigate(event: KeyboardEvent) {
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

export function scroll(event: WheelEvent) {
	if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
	const strip = event.currentTarget as HTMLElement;
	const before = strip.scrollLeft;
	strip.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1);
	if (before !== strip.scrollLeft) {
		event.preventDefault();
		event.stopPropagation();
	}
}

const observers = new WeakMap<AbortSignal, ReturnType<typeof observeStrip>>();
export interface StripServices extends TabsServices {
	observe: ReturnType<typeof observeStrip>;
	navigate: typeof navigate;
	scroll: typeof scroll;
}

export function stripServices(services: TabsServices, signal: AbortSignal): StripServices {
	let observe = observers.get(signal);
	if (!observe) {
		observe = observeStrip();
		observers.set(signal, observe);
	}
	return { ...services, observe, navigate, scroll };
}

function render(view: typeof tabsView) {
	return (inputs: TabsInputs, { services, signal }: { services: TabsServices; signal: AbortSignal }) => view(inputs, stripServices(services, signal));
}

export const tabs = defineMunIsland<TabsInputs, TabsServices>(render(tabsView));
if (import.meta.hot) import.meta.hot.accept('../components/MkTabs.mun', module => {
	if (module) tabs.replaceRender(render(module.tabsView));
});
