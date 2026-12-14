/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Motion for stack sheets, the panels that replaced floating windows.
 *
 * A sheet slides in from the trailing edge (the bottom edge on the compact
 * tier). Only one sheet is ever on screen: opening another dismisses the
 * current one, so sheets never overlap. Every value is driven by the Mün
 * spring engine; nothing uses CSS transitions.
 *
 * When the sheet was opened by a button it pops out of that button instead of
 * sliding: the panel morphs from the button's rect to its own (a container
 * transform) while its content fades in late, and on close it shrinks back
 * into the button, wherever the button is by then.
 */

import { animate, motionValue, spring, VelocityTracker } from '@mun-ui/animation';
import type { AnimationControls } from '@mun-ui/animation';
import { liveOriginRect } from '@/utility/sheet-origin.js';
import type { SheetOrigin } from '@/utility/sheet-origin.js';

export type SheetAxis = 'x' | 'y';

const ENTER = { response: 0.38, dampingRatio: 0.88 };
const EXIT = { response: 0.26, dampingRatio: 1 };
// The morph reads as a pop: a little bounce out, a firm fold back in.
const POP_IN = { response: 0.42, dampingRatio: 0.78 };
const POP_OUT = { response: 0.3, dampingRatio: 0.95 };
const RADIUS = 20;
const DEPTH = { response: 0.34, dampingRatio: 0.92 };
// How far a drag must go (fraction of the sheet) or how fast, to dismiss.
const DISMISS_FRACTION = 0.33;
const DISMISS_VELOCITY = 900;

const stack: StackSheet[] = [];

function reduced(animated: boolean) {
	return !animated || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function restack() {
	const top = stack.length - 1;
	stack.forEach((sheet, index) => sheet.setDepth(top - index));
}

export class StackSheet {
	/** 0 = off-screen, 1 = in place. */
	private readonly presence = motionValue(0);
	/** Steps below the top of the stack; fractional while animating. */
	private readonly depth = motionValue(0);
	/** Drag offset along the axis, in px, while the user pulls the sheet. */
	private drag = 0;
	private motions: (AnimationControls | null)[] = [null, null];
	private unsubscribers: (() => void)[] = [];
	private closing = false;

	constructor(
		private readonly el: HTMLElement,
		private readonly axis: SheetAxis,
		private readonly animated: boolean,
		private readonly onDismiss: () => void,
		private origin: SheetOrigin | null = null,
	) {
		const paint = () => this.paint();
		this.unsubscribers.push(this.presence.subscribeValue(paint, { emitCurrent: false }), this.depth.subscribeValue(paint, { emitCurrent: false }));
		this.paint();
	}

	open() {
		// One slide-over at a time: the previous sheet leaves as this one arrives.
		for (const other of stack.splice(0)) other.onDismiss();
		stack.push(this);
		restack();
		this.measure();
		this.run(0, this.presence, 1, this.origin ? POP_IN : ENTER);
	}

	/** Slides the sheet out; resolves when it has left the screen. */
	close(): Promise<void> {
		if (this.closing) return Promise.resolve();
		this.closing = true;
		const at = stack.indexOf(this);
		if (at >= 0) stack.splice(at, 1);
		restack();
		this.el.style.pointerEvents = 'none';
		return new Promise(resolve => {
			if (this.origin) { this.measure(); this.from = liveOriginRect(this.origin); }
			const controls = this.run(0, this.presence, 0, this.origin ? POP_OUT : EXIT);
			if (controls == null) resolve();
			else void controls.finished.then(() => resolve(), () => resolve());
		});
	}

	setDepth(depth: number) {
		this.el.inert = depth > 0;
		this.run(1, this.depth, depth, DEPTH);
	}

	/** Lets the user pull the sheet away by its header. */
	beginDrag(ev: PointerEvent) {
		if (this.closing || ev.button !== 0) return;
		const start = this.axis === 'x' ? ev.clientX : ev.clientY;
		const size = this.axis === 'x' ? this.el.offsetWidth : this.el.offsetHeight;
		const tracker = new VelocityTracker();
		let moved = false;
		// A pulled sheet slides away instead of folding into its button.
		this.origin = null;
		this.el.style.transformOrigin = '';
		this.el.style.removeProperty('--sheet-radius');
		this.motions[0]?.cancel();
		const move = (e: PointerEvent) => {
			const delta = (this.axis === 'x' ? e.clientX : e.clientY) - start;
			if (!moved && Math.abs(delta) < 4) return;
			moved = true;
			// Pulling towards the page rubber-bands; pulling away follows the finger.
			this.drag = delta >= 0 ? delta : delta / 6;
			tracker.add(this.drag, e.timeStamp);
			this.paint();
		};
		const end = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', end);
			window.removeEventListener('pointercancel', end);
			if (!moved) return;
			const velocity = tracker.velocity;
			if (this.drag > size * DISMISS_FRACTION || velocity > DISMISS_VELOCITY) {
				// Fold the drag into presence so the exit continues from the finger.
				this.presence.set(Math.max(0, 1 - this.drag / Math.max(1, size)));
				this.drag = 0;
				this.onDismiss();
			} else {
				const from = this.drag;
				const offset = motionValue(from);
				offset.subscribeValue(v => { this.drag = v; this.paint(); }, { emitCurrent: false });
				if (reduced(this.animated)) { this.drag = 0; this.paint(); } else animate(offset, 0, spring(ENTER));
			}
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', end);
		window.addEventListener('pointercancel', end);
	}

	dispose() {
		const at = stack.indexOf(this);
		if (at >= 0) { stack.splice(at, 1); restack(); }
		for (const m of this.motions) m?.cancel();
		for (const off of this.unsubscribers) off();
	}

	private run(slot: 0 | 1, value: ReturnType<typeof motionValue>, to: number, spec: typeof ENTER) {
		this.motions[slot]?.cancel();
		if (reduced(this.animated)) {
			value.set(to);
			this.motions[slot] = null;
			return null;
		}
		const controls = animate(value, to, spring(spec));
		this.motions[slot] = controls;
		return controls;
	}

	/** The sheet's own resting rect and where it pops from. */
	private rest: { x: number; y: number; w: number; h: number } | null = null;
	private from: DOMRect | null = null;

	private measure() {
		const transform = this.el.style.transform;
		this.el.style.transform = 'none';
		const r = this.el.getBoundingClientRect();
		this.el.style.transform = transform;
		this.rest = { x: r.left, y: r.top, w: r.width, h: r.height };
		if (this.origin && this.from == null) this.from = this.origin.rect;
	}

	private paint() {
		const p = this.presence.get();
		if (this.origin && this.rest && this.from) {
			this.paintMorph(p, this.rest, this.from);
			return;
		}
		const d = Math.min(this.depth.get(), 3);
		const size = this.axis === 'x' ? this.el.offsetWidth : this.el.offsetHeight;
		const along = (1 - p) * (size + 24) + this.drag - d * (this.axis === 'x' ? 28 : 14);
		const scale = 1 - d * 0.04;
		this.el.style.transform = this.axis === 'x'
			? `translate3d(${along}px, 0, 0) scale(${scale})`
			: `translate3d(0, ${along}px, 0) scale(${scale})`;
		this.el.style.setProperty('--sheet-dim', String(Math.min(d, 1) * 0.35));
		this.el.style.setProperty('--sheet-presence', String(Math.max(0, Math.min(1, p))));
	}

	private paintMorph(p: number, rest: { x: number; y: number; w: number; h: number }, from: DOMRect) {
		const lerp = (a: number, b: number) => a + (b - a) * p;
		const sx = Math.max(0.01, lerp(from.width / rest.w, 1));
		const sy = Math.max(0.01, lerp(from.height / rest.h, 1));
		const tx = lerp(from.left - rest.x, 0);
		const ty = lerp(from.top - rest.y, 0);
		// Start as the button's own pill and keep corners round while scaled.
		const radius = lerp(Math.min(from.height / 2, RADIUS * 1.5), RADIUS);
		this.el.style.transformOrigin = '0 0';
		this.el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${sx}, ${sy})`;
		this.el.style.setProperty('--sheet-radius', `${radius / sx}px / ${radius / sy}px`);
		this.el.style.setProperty('--sheet-dim', '0');
		// Content waits until the panel is mostly open, and leaves first on close.
		this.el.style.setProperty('--sheet-presence', String(Math.max(0, Math.min(1, (p - 0.45) / 0.4))));
	}
}
