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
 * sliding, with the original window unfold (a circle reveal scaled from the
 * button), and on close shrinks back into the button wherever it is by then.
 */

import { animate, motionValue, spring, VelocityTracker } from '@mun-ui/animation';
import type { AnimationControls } from '@mun-ui/animation';
import { liveOriginRect } from '@/utility/sheet-origin.js';
import type { SheetOrigin } from '@/utility/sheet-origin.js';

export type SheetAxis = 'x' | 'y';

const ENTER = { response: 0.38, dampingRatio: 0.88 };
const EXIT = { response: 0.26, dampingRatio: 1 };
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
		if (this.origin && this.animated) {
			// The pop is the original window unfold, keyframe for keyframe.
			this.presence.set(1);
			this.unfold(true);
			return;
		}
		this.run(0, this.presence, 1, ENTER);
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
			if (this.origin && this.animated) {
				void this.unfold(false).finished.then(() => resolve(), () => resolve());
				return;
			}
			const controls = this.run(0, this.presence, 0, EXIT);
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

	/** Where the reveal circle is centred: the sheet's point nearest the button. */
	private tip(): { x: number; y: number } {
		const box = this.el.getBoundingClientRect();
		const o = liveOriginRect(this.origin!);
		const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));
		return {
			x: clamp(o.left + o.width / 2 - box.left, 28, box.width - 28),
			y: clamp(o.top + o.height / 2 - box.top, 28, box.height - 28),
		};
	}

	/**
	 * Circle reveal centred on the tip, scaled down onto the button's centre,
	 * and back; the button presses in as the sheet leaves it and pops when the
	 * sheet lands in it.
	 */
	private unfold(opening: boolean): Animation {
		const tip = this.tip();
		const box = this.el.getBoundingClientRect();
		const o = liveOriginRect(this.origin!);
		const scale = 0.2;
		const folded = {
			clipPath: `circle(${Math.min(o.width, o.height) / 2 / scale}px at ${tip.x}px ${tip.y}px)`,
			transform: `translate(${o.left + o.width / 2 - (box.left + tip.x)}px, ${o.top + o.height / 2 - (box.top + tip.y)}px) scale(${scale})`,
			transformOrigin: `${tip.x}px ${tip.y}px`,
			opacity: 0.2,
		};
		const far = Math.hypot(Math.max(tip.x, box.width - tip.x), Math.max(tip.y, box.height - tip.y)) + 80;
		const open = {
			clipPath: `circle(${far}px at ${tip.x}px ${tip.y}px)`,
			transform: 'translate(0px, 0px) scale(1)',
			transformOrigin: `${tip.x}px ${tip.y}px`,
			opacity: 1,
		};
		this.pulseOrigin(opening
			? [{ transform: 'scale(1)' }, { transform: 'scale(0.86)', offset: 0.3 }, { transform: 'scale(1)' }]
			: [{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.35 }, { transform: 'scale(1)' }], opening ? 380 : 360, opening ? 0 : 200);
		return opening
			? this.el.animate([folded, open], { duration: 420, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)' })
			: this.el.animate([open, folded], { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.75, 0.2)', fill: 'forwards' });
	}

	private pulseOrigin(frames: Keyframe[], duration: number, delay: number) {
		if (this.origin == null || !this.origin.el.isConnected) return;
		try {
			this.origin.el.animate(frames, { duration, delay, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.4)' });
		} catch {
			// Not animatable: the sheet's own motion is enough.
		}
	}

	private paint() {
		const p = this.presence.get();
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
}
