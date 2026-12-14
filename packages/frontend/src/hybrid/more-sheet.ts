/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { State, viewHost } from '@mun-ui/core';
import { mount } from '@mun-ui/web';
import { animate, motionValue, spring } from '@mun-ui/animation';
import { moreSheetView } from '../ui/_common_/more-sheet.mun';
import type { AnimationControls } from '@mun-ui/animation';
import type { IslandDefinition } from './contracts.js';
import type { SidebarItem } from './sidebar.js';
import { isFocusable } from '@/utility/focus.js';

export interface MoreSheetInputs extends Record<string, unknown> {
	readonly account: Readonly<{ name: string; username: string; host: string; avatarUrl: string | null }> | null;
	readonly slots: readonly SidebarItem[];
	readonly destinations: readonly SidebarItem[];
	readonly widgetsActive: boolean;
	readonly animated: boolean;
	readonly text: Readonly<Record<'title' | 'account' | 'pinned' | 'edit' | 'widgets' | 'all' | 'close' | 'unread', string>>;
}
export interface MoreSheetHandle {
	close(): Promise<void>;
}
export interface MoreSheetServices {
	open(key: string, anchor: HTMLElement): void;
	widgets(): void;
	accountMenu(anchor: HTMLElement): void;
	editSlots(anchor: HTMLElement): void;
	/** Called once the dismissal has finished; the host then unmounts the island. */
	closed(): void;
	ready(handle: MoreSheetHandle): void;
}

// Critically damped: the sheet settles without overshoot, and leaves a little
// faster than it arrives so dismissal never feels like it lingers.
const PRESENT = { response: 0.34, dampingRatio: 1 } as const;
const DISMISS = { response: 0.24, dampingRatio: 1 } as const;

/**
 * Owns the sheet's lifetime: presentation, drag dismissal, focus containment
 * and restoration. Motion is a single progress value from @mun-ui/animation,
 * so a drag, a tap on the backdrop and Escape all retarget the same spring.
 */
export class MoreSheet implements MoreSheetHandle {
	readonly inputs;
	readonly progress = motionValue(0);
	private backdrop?: HTMLElement;
	private panel?: HTMLElement;
	private restore: HTMLElement | null = null;
	private motion?: AnimationControls;
	private stopValue?: () => void;
	private closing?: Promise<void>;
	private stopped = false;
	private active = false;
	private frame = 0;
	private drag?: { id: number; startY: number; lastY: number; lastT: number; velocity: number; height: number };

	constructor(inputs: MoreSheetInputs, readonly services: MoreSheetServices) {
		this.inputs = State(inputs);
	}
	update(inputs: MoreSheetInputs) { this.inputs.value = inputs; }

	private get animated() { return this.inputs.value.animated && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
	readonly setBackdrop = (element: HTMLElement | null) => { this.backdrop = element ?? undefined; };
	readonly setPanel = (element: HTMLElement | null) => { this.panel = element ?? undefined; };

	private render(value: number) {
		const p = Math.max(0, Math.min(1, value));
		if (this.backdrop) this.backdrop.style.opacity = String(p);
		if (this.panel) this.panel.style.transform = value >= 1 ? 'none' : `translate3d(0, ${(1 - value) * this.panel.offsetHeight}px, 0)`;
	}

	readonly appear = () => {
		if (this.active || this.stopped) return;
		this.active = true;
		this.restore = window.document.activeElement instanceof HTMLElement ? window.document.activeElement : null;
		this.stopValue = this.progress.subscribeValue(value => this.render(value));
		this.progress.set(this.animated ? 0 : 1);
		this.render(this.progress.get());
		window.document.addEventListener('focusin', this.focusin);
		// Wait one frame so the panel has its height before the spring starts.
		this.frame = requestAnimationFrame(() => {
			this.frame = 0;
			if (this.stopped) return;
			this.panel?.focus({ preventScroll: true });
			if (this.animated) this.motion = animate(this.progress, 1, spring(PRESENT));
		});
	};

	close(): Promise<void> {
		if (this.closing) return this.closing;
		if (this.stopped) return Promise.resolve();
		cancelAnimationFrame(this.frame);
		if (this.panel) this.panel.style.pointerEvents = 'none';
		this.closing = (async () => {
			this.motion?.cancel();
			if (this.animated) {
				this.motion = animate(this.progress, 0, spring(DISMISS));
				await this.motion.finished;
			}
			if (this.stopped) return;
			const target = this.restore;
			this.services.closed();
			// Restore focus to the control that opened the sheet, if it still exists.
			if (target?.isConnected) target.focus({ preventScroll: true });
		})();
		return this.closing;
	}
	readonly dismiss = () => { void this.close(); };

	/** Runs a destination and dismisses the sheet; windows open above the timeline. */
	readonly choose = (run: () => void) => { run(); void this.close(); };

	readonly keydown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); void this.close(); return; }
		if (event.key === 'Tab') { this.cycle(event); return; }
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			this.step(event.key === 'ArrowDown' ? 1 : -1);
		}
	};
	private focusables() {
		return this.panel ? Array.from(this.panel.querySelectorAll<HTMLElement>('button, a[href]')).filter(isFocusable) : [];
	}
	private step(direction: number) {
		const all = this.focusables();
		if (all.length === 0) return;
		const index = all.indexOf(window.document.activeElement as HTMLElement);
		const next = index < 0 ? (direction > 0 ? 0 : all.length - 1) : (index + direction + all.length) % all.length;
		all[next].focus();
	}
	private cycle(event: KeyboardEvent) {
		const all = this.focusables();
		if (all.length === 0) return;
		const first = all[0], last = all[all.length - 1];
		const current = window.document.activeElement;
		if (event.shiftKey && (current === first || current === this.panel)) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && current === last) {
			event.preventDefault();
			first.focus();
		}
	}
	// The sheet is modal: focus that escapes (e.g. via a screen reader) comes back.
	private focusin = (event: FocusEvent) => {
		if (this.stopped || this.closing || !this.panel || this.panel.contains(event.target as Node)) return;
		// Popup menus opened from the sheet (account switcher, pin editor) live elsewhere.
		if ((event.target as HTMLElement | null)?.closest?.('[role=menu], [role=dialog]')) return;
		this.panel.focus({ preventScroll: true });
	};

	// ---- Drag to dismiss, from the handle and header ----
	readonly pointerdown = (event: PointerEvent) => {
		if (this.closing || !this.panel || (event.pointerType === 'mouse' && event.button !== 0)) return;
		if ((event.target as HTMLElement).closest('button')) return;
		this.motion?.cancel();
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		this.drag = { id: event.pointerId, startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0, height: this.panel.offsetHeight || 1 };
	};
	readonly pointermove = (event: PointerEvent) => {
		const drag = this.drag;
		if (!drag || drag.id !== event.pointerId) return;
		const dt = Math.max(1, event.timeStamp - drag.lastT);
		drag.velocity = (event.clientY - drag.lastY) / dt;
		drag.lastY = event.clientY;
		drag.lastT = event.timeStamp;
		const dy = event.clientY - drag.startY;
		// Pulling up past the resting point resists instead of detaching the sheet.
		const offset = dy < 0 ? -Math.sqrt(-dy) * 2 : dy;
		this.progress.set(1 - offset / drag.height);
	};
	readonly pointerup = (event: PointerEvent) => {
		const drag = this.drag;
		if (!drag || drag.id !== event.pointerId) return;
		this.drag = undefined;
		const dy = event.clientY - drag.startY;
		if (event.type !== 'pointercancel' && (dy > drag.height * 0.28 || (drag.velocity > 0.5 && dy > 12))) { void this.close(); return; }
		this.motion = animate(this.progress, 1, spring(this.animated ? PRESENT : { response: 0.01, dampingRatio: 1 }));
	};

	readonly dispose = () => {
		if (this.stopped) return;
		this.stopped = true;
		cancelAnimationFrame(this.frame);
		this.motion?.cancel();
		this.stopValue?.();
		window.document.removeEventListener('focusin', this.focusin);
	};
}

export const moreSheetIsland: IslandDefinition<MoreSheetInputs, MoreSheetServices> = {
	mount(host, context) {
		const sheet = new MoreSheet(context.inputs.getSnapshot(), context.services);
		const unsubscribe = context.inputs.subscribe(inputs => sheet.update(inputs));
		let unmount: () => void;
		try {
			unmount = mount(viewHost('MoreSheet', moreSheetView, {}, () => moreSheetView(sheet)), host);
			context.services.ready(sheet);
		} catch (error) {
			unsubscribe(); sheet.dispose(); throw error;
		}
		let disposed = false;
		return () => {
			if (disposed) return;
			disposed = true;
			unsubscribe(); sheet.dispose(); unmount();
		};
	},
};
