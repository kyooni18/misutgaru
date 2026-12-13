/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { State, viewHost } from '@mun-ui/core';
import { mount } from '@mun-ui/web';
import { animate, motionValue, spring } from '@mun-ui/animation';
import { menuView } from '../components/MkMenu.mun';
import type { AnimationControls } from '@mun-ui/animation';
import type { IslandDefinition } from './contracts.js';
import type { MenuEntry, MenuHandle, MenuInputs, MenuServices } from './menu-types.js';
import { floatingBoundary, measureFloating, placeFloating } from '@/utility/floating-position.js';
import { isFocusable } from '@/utility/focus.js';
import { makeHotkey } from '@/utility/hotkey.js';

// The controller owns native menu lifetimes, focus, hover prediction and async
// children. No Vue runtime, VNodes or reactivity is used by this island.
let nextId = 0;
export class NativeMenu implements MenuHandle {
	readonly id = nextId++;
	readonly inputs;
	readonly child = State<NativeMenu | null>(null);
	readonly guard = State({ enabled: false, top: 0, polygon: 'polygon(0 0, 0 0, 0 0)' });
	readonly progress = motionValue(0);
	root?: HTMLElement;
	items?: HTMLElement;
	childHost?: HTMLElement;
	boundary?: HTMLElement;
	anchor?: HTMLElement;
	showingKey?: number;
	private stopped = false;
	private closing?: Promise<void>;
	private childRequest = 0;
	private pendingKey?: number;
	private timer?: number;
	private frame = 0;
	private positionFrame = 0;
	private motion?: AnimationControls;
	private motionStop?: () => void;
	private ro?: ResizeObserver;
	private cleanups: (() => void)[] = [];
	private active = false;

	constructor(inputs: MenuInputs, readonly services: MenuServices, readonly parent?: NativeMenu) {
		this.inputs = State(inputs);
	}
	update(inputs: MenuInputs) {
		this.inputs.value = inputs;
		const child = this.child.value;
		if (child) child.update({ ...inputs, items: child.inputs.value.items, nested: true, asDrawer: false, align: 'left', maxHeight: undefined });
	}
	get preferClick() { return this.inputs.value.big || this.inputs.value.asDrawer; }
	readonly setRoot = (element: HTMLElement | null) => { this.root = element ?? undefined; };
	readonly setItems = (element: HTMLElement | null) => { this.items = element ?? undefined; };
	readonly setChildHost = (element: HTMLElement | null) => { this.childHost = element ?? undefined; };
	readonly setBoundary = (element: HTMLElement | null) => { this.boundary = element ?? undefined; };
	readonly keydown = (event: KeyboardEvent) => {
		this.hotkey(event);
		event.stopPropagation();
	};
	private hotkey = makeHotkey({
		'up|k|shift+tab': { allowRepeat: true, callback: () => this.focus(-1) },
		'down|j|tab': { allowRepeat: true, callback: () => this.focus(1) },
		esc: { allowRepeat: true, callback: () => { void this.close(); } },
	});

	readonly appear = () => {
		if (this.active || this.stopped) return;
		this.active = true;
		if (!this.inputs.value.nested) window.document.addEventListener('focusin', this.focusin, { passive: true });
		window.document.addEventListener('mousedown', this.mousedown, { passive: true });
		this.motionStop = this.progress.subscribeValue(value => {
			if (!this.items || !this.root) return;
			// Only the foreground panel fades: an opacity ancestor would create a
			// backdrop root and break ProgressiveBlur, particularly in Safari.
			this.items.style.opacity = String(Math.max(0, Math.min(1, value)));
			const startScale = this.inputs.value.presentation === 'floating' ? 0.94 : 0.98;
			this.items.style.transform = value === 1 ? '' : `scale(${startScale + value * (1 - startScale)})`;
			this.root.style.setProperty('--menu-progress', String(Math.max(0, Math.min(1, value))));
		});
		if (this.items && this.animated) this.items.style.willChange = 'transform, opacity';
		this.progress.set(this.animated ? 0 : 1);
		this.position();
		this.ro = new ResizeObserver(() => this.schedulePosition());
		if (this.childHost) this.ro.observe(this.childHost);
		if (this.anchor) this.ro.observe(this.anchor);
		if (this.parent) {
			window.addEventListener('resize', this.schedulePosition, { passive: true });
			window.addEventListener('scroll', this.schedulePosition, { passive: true, capture: true });
			window.visualViewport?.addEventListener('resize', this.schedulePosition, { passive: true });
			window.visualViewport?.addEventListener('scroll', this.schedulePosition, { passive: true });
		}
		this.frame = requestAnimationFrame(() => {
			this.frame = 0;
			if (this.stopped) return;
			this.position();
			if (!this.inputs.value.nested) this.items?.focus({ preventScroll: true });
			if (this.animated) {
				this.motion = animate(this.progress, 1, spring(this.inputs.value.presentation === 'floating'
				? { response: 0.38, dampingRatio: 0.82 }
				: { response: 0.3, dampingRatio: 0.88 }));
				void this.motion.finished.then(() => {
					if (!this.stopped && !this.closing && this.items) this.items.style.willChange = '';
				});
			}
		});
	};
	private get animated() { return this.inputs.value.animated && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
	private focus(direction: number) {
		if (this.stopped || !this.items?.contains(window.document.activeElement)) return;
		const focusable = Array.from(this.items.children).filter(isFocusable);
		const index = focusable.indexOf(window.document.activeElement as HTMLElement);
		const next = direction < 0 ? (index > 0 ? index - 1 : focusable.length - 1) : (index + 1) % focusable.length;
		(focusable[next] ?? this.items).focus();
	}
	private focusin = (event: FocusEvent) => {
		if (this.stopped || this.closing || this.root?.contains(event.target as Node)) return;
		queueMicrotask(() => {
			if (this.stopped || this.closing || !isFocusable(this.items)) return;
			this.items.focus({ preventScroll: true });
			this.focus(1);
		});
	};
	private mousedown = (event: MouseEvent) => {
		if (this.stopped || this.anchor?.contains(event.target as Node)) return;
		const child = this.child.value;
		if (child?.childHost?.contains(event.target as Node)) return;
		if (this.showingAnchor?.contains(event.target as Node)) return;
		this.closeChild();
	};
	private showingAnchor?: HTMLElement;
	readonly itemEnter = () => {
		this.itemLeave();
		this.timer = window.setTimeout(() => this.closeChild(), 300);
	};
	readonly itemLeave = () => { window.clearTimeout(this.timer); this.timer = undefined; };
	readonly resetGuard = () => {
		if (this.guard.value.enabled) this.guard.value = { ...this.guard.value, enabled: false };
	};
	readonly parentMove = (event: MouseEvent) => {
		const input = this.inputs.value;
		const child = this.child.value;
		if (input.debugDisablePredictionCone || input.big || !child?.childHost || !this.items) return;
		event.stopPropagation();
		const item = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const root = this.items.getBoundingClientRect();
		const submenu = child.childHost.getBoundingClientRect();
		const right = submenu.left > root.left;
		const x = event.clientX - item.left;
		const y = event.clientY - root.top;
		const scale = Math.min(right ? item.width - x : x, 300) / 300;
		const pad = 70 + 30 * scale;
		const cursor = x - (right ? 3 : -3);
		const top = submenu.top - root.top - pad;
		const bottom = submenu.bottom - root.top + pad;
		this.guard.value = {
			enabled: true, top: this.items.scrollTop,
			polygon: right ? `polygon(${cursor}px ${y}px, 101% ${top}px, 101% ${bottom}px)` : `polygon(0% ${top}px, 0% ${bottom}px, ${cursor}px ${y}px)`,
		};
	};
	readonly open = (item: MenuEntry, event: Event) => this.openChildren(item, event).catch(error => {
		console.error('Menu children failed to resolve', error);
	});
	private async openChildren(item: MenuEntry, event: Event) {
		if (this.stopped || this.closing || item.disabled) return;
		event.stopPropagation();
		const anchor = event.currentTarget as HTMLElement;
		this.itemLeave();
		// Touch/keyboard activation must work regardless of the sizing preference.
		// A synthesized click after hover must not restart the child spring/feed.
		if (this.showingKey === item.key) {
			this.childRequest++;
			this.pendingKey = undefined;
			return;
		}
		if (this.pendingKey === item.key) return;
		const request = ++this.childRequest;
		this.pendingKey = item.key;
		try {
			if (this.inputs.value.asDrawer) {
				await item.drawerChildren?.(anchor, () => {
					if (this.stopped || request !== this.childRequest) return false;
					this.services.hide();
					return true;
				});
				if (!this.stopped && request === this.childRequest) await this.close();
				return;
			}
			const feed = await item.children?.();
			if (!feed) return;
			if (this.stopped || this.closing || request !== this.childRequest || !anchor.isConnected) { feed.dispose(); return; }
			this.closeChild(false);
			this.showingKey = item.key;
			this.showingAnchor = anchor;
			const child = new NativeMenu({ ...this.inputs.value, items: feed.getSnapshot(), asDrawer: false, nested: true, align: 'left', maxHeight: undefined }, {
				...this.services,
				closing: undefined,
				close: actioned => { if (actioned) void this.close(true); else this.closeChild(); },
			}, this);
			child.anchor = anchor;
			child.cleanups.push(feed.subscribe(items => child.update({ ...child.inputs.value, items })), feed.dispose);
			this.child.value = child;
		} finally {
			if (request === this.childRequest) this.pendingKey = undefined;
		}
	}
	private closeChild(invalidate = true) {
		if (invalidate) { this.childRequest++; this.pendingKey = undefined; }
		this.itemLeave();
		this.child.value?.dispose();
		this.child.value = null;
		this.showingKey = undefined;
		this.showingAnchor = undefined;
		this.resetGuard();
	}
	readonly activate = (item: MenuEntry, event: PointerEvent) => {
		event.preventDefault();
		if (this.stopped || this.closing || item.disabled) return;
		if (item.type === 'switch') { item.toggle?.(); return; }
		if (item.active) { if (item.type !== 'radioOption') void this.close(); return; }
		item.action?.(event);
		if (item.type !== 'radioOption') void this.close(true);
	};
	close(actioned = false): Promise<void> {
		if (this.closing) return this.closing;
		if (this.stopped) return Promise.resolve();
		if (this.parent && actioned) return this.parent.close(true);
		this.services.closing?.();
		this.closeChild();
		cancelAnimationFrame(this.frame);
		this.frame = 0;
		if (this.items) {
			this.items.style.pointerEvents = 'none';
			if (this.animated) this.items.style.willChange = 'transform, opacity';
		}
		this.closing = (async () => {
			if (this.animated) {
				this.motion = animate(this.progress, 0, spring({ response: 0.22, dampingRatio: 1 }));
				await this.motion.finished;
			}
			if (!this.stopped) this.services.close(actioned);
		})();
		return this.closing;
	}
	private schedulePosition = (event?: Event) => {
		if (event?.type === 'scroll' && this.childHost?.contains(event.target as Node)) return;
		if (this.positionFrame || this.stopped) return;
		this.positionFrame = requestAnimationFrame(() => { this.positionFrame = 0; this.position(); });
	};
	private position() {
		if (!this.parent?.root || !this.anchor || !this.childHost || !this.boundary) return;
		const root = this.parent.root.getBoundingClientRect();
		const boundary = floatingBoundary(this.boundary);
		const size = measureFloating(this.childHost, boundary);
		const placement = placeFloating(this.anchor.getBoundingClientRect(), size, boundary, 'right', 0);
		this.childHost.style.setProperty('--menu-origin', placement.side === 'left' ? 'right top' : 'left top');
		this.childHost.style.left = `${placement.left - root.left}px`;
		this.childHost.style.top = `${placement.top - root.top}px`;
	}
	readonly dispose = () => {
		if (this.stopped) return;
		this.stopped = true;
		this.closeChild();
		this.motion?.cancel();
		this.motionStop?.();
		cancelAnimationFrame(this.frame);
		cancelAnimationFrame(this.positionFrame);
		this.ro?.disconnect();
		window.document.removeEventListener('focusin', this.focusin);
		window.document.removeEventListener('mousedown', this.mousedown);
		window.removeEventListener('resize', this.schedulePosition);
		window.removeEventListener('scroll', this.schedulePosition, true);
		window.visualViewport?.removeEventListener('resize', this.schedulePosition);
		window.visualViewport?.removeEventListener('scroll', this.schedulePosition);
		for (const cleanup of this.cleanups.splice(0)) cleanup();
	};
}

export const menuIsland: IslandDefinition<MenuInputs, MenuServices> = {
	mount(host, context) {
		const controller = new NativeMenu(context.inputs.getSnapshot(), context.services);
		const unsubscribe = context.inputs.subscribe(inputs => controller.update(inputs));
		let unmount: () => void;
		try {
			unmount = mount(viewHost('NativeMenu', menuView, {}, () => menuView(controller)), host);
			context.services.ready(controller);
		} catch (error) {
			unsubscribe(); controller.dispose(); throw error;
		}
		let disposed = false;
		return () => {
			if (disposed) return;
			disposed = true;
			unsubscribe(); controller.dispose(); unmount();
		};
	},
};
