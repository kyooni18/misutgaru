/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { animate, motionValue, spring } from '@mun-ui/animation';
import type { AnimationControls } from '@mun-ui/animation';

/**
 * Where a slide-over came from. The sheet grows out of the button that was
 * pressed and shrinks back into it when dismissed. Callers do not pass the
 * button around: the last click is remembered here and picked up when the
 * sheet mounts a moment later.
 */

export type SheetOrigin = {
	el: Element;
	/** Rect at the time the sheet opened; used if the element has gone by close. */
	rect: DOMRect;
};

const CLICKABLE = 'button, a, [role="button"], [role="menuitem"], [role="tab"], ._button, ._buttonPrimary';
// A sheet opens synchronously or within a few frames of the press.
const FRESH_MS = 1500;

let last: { el: Element; at: number } | null = null;

window.document.addEventListener('click', ev => {
	const target = ev.target;
	if (!(target instanceof Element)) return;
	last = { el: target.closest(CLICKABLE) ?? target, at: Date.now() };
}, true);

/** The button that just opened a sheet, or null when there is none to grow from. */
export function takeSheetOrigin(): SheetOrigin | null {
	const entry = last;
	last = null;
	if (entry == null || Date.now() - entry.at > FRESH_MS || !entry.el.isConnected) return null;
	const rect = entry.el.getBoundingClientRect();
	if (rect.width === 0 || rect.height === 0) return null;
	return { el: entry.el, rect };
}

/** Rect of the origin now, falling back to where it was. */
export function liveOriginRect(origin: SheetOrigin): DOMRect {
	if (!origin.el.isConnected) return origin.rect;
	const rect = origin.el.getBoundingClientRect();
	return rect.width === 0 || rect.height === 0 ? origin.rect : rect;
}

/** The origin's corner radius in px, capped at a full pill/circle. */
function originRadius(origin: SheetOrigin, rect: DOMRect): number {
	const cap = Math.min(rect.width, rect.height) / 2;
	if (!origin.el.isConnected) return cap;
	const raw = getComputedStyle(origin.el).borderTopLeftRadius.split(' ')[0];
	const n = parseFloat(raw);
	if (!Number.isFinite(n)) return cap;
	return Math.min(cap, raw.endsWith('%') ? n / 100 * Math.min(rect.width, rect.height) : n);
}

/**
 * The pop: a circle reveal centred on the surface's point nearest the origin,
 * scaled down onto the origin's centre, and back. The origin presses in as the
 * surface leaves it and pops when the surface lands in it. `fade` dims the
 * whole surface; leave it off for surfaces with a backdrop blur, which opacity
 * on the element would break.
 *
 * A clip-path on `el` would also break such a blur: it makes `el` a backdrop
 * root, so the blur inside sees nothing behind the surface until the clip is
 * dropped. Pass `clipTargets` to clip those elements (each blur layer and the
 * content) one by one instead, leaving `el` itself unclipped.
 */
export function popFromOrigin(el: HTMLElement, origin: SheetOrigin, opening: boolean, fade = true, clipTargets?: HTMLElement[]): Animation {
	const box = el.getBoundingClientRect();
	const o = liveOriginRect(origin);
	const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));
	const edge = Math.min(28, box.width / 2, box.height / 2);
	const tip = {
		x: clamp(o.left + o.width / 2 - box.left, edge, box.width - edge),
		y: clamp(o.top + o.height / 2 - box.top, edge, box.height - edge),
	};
	const scale = 0.2;
	const folded: Keyframe = {
		clipPath: `circle(${Math.min(o.width, o.height) / 2 / scale}px at ${tip.x}px ${tip.y}px)`,
		transform: `translate(${o.left + o.width / 2 - (box.left + tip.x)}px, ${o.top + o.height / 2 - (box.top + tip.y)}px) scale(${scale})`,
		transformOrigin: `${tip.x}px ${tip.y}px`,
		...(fade ? { opacity: 0.2 } : {}),
	};
	const far = Math.hypot(Math.max(tip.x, box.width - tip.x), Math.max(tip.y, box.height - tip.y)) + 80;
	const open: Keyframe = {
		clipPath: `circle(${far}px at ${tip.x}px ${tip.y}px)`,
		transform: 'translate(0px, 0px) scale(1)',
		transformOrigin: `${tip.x}px ${tip.y}px`,
		...(fade ? { opacity: 1 } : {}),
	};
	if (clipTargets) {
		delete folded.clipPath;
		delete open.clipPath;
		const timing: KeyframeAnimationOptions = opening
			? { duration: 420, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)' }
			: { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.75, 0.2)', fill: 'forwards' };
		// The clip starts as the origin itself (a pill or a circle), drawn in the
		// sheet's unscaled space so the scale maps it exactly onto the button,
		// and grows as a rounded rectangle into the whole surface.
		const hw = o.width / 2 / scale;
		const hh = o.height / 2 / scale;
		const round = originRadius(origin, o) / scale;
		for (const target of clipTargets) {
			const r = target.getBoundingClientRect();
			const dx = r.left - box.left;
			const dy = r.top - box.top;
			const from = { clipPath: `inset(${tip.y - hh - dy}px ${r.width - (tip.x + hw - dx)}px ${r.height - (tip.y + hh - dy)}px ${tip.x - hw - dx}px round ${round}px)` };
			const to = { clipPath: 'inset(0px 0px 0px 0px round 0px)' };
			target.animate(opening ? [from, to] : [to, from], timing);
		}
	}
	if (origin.el.isConnected) {
		try {
			origin.el.animate(opening
				? [{ transform: 'scale(1)' }, { transform: 'scale(0.86)', offset: 0.3 }, { transform: 'scale(1)' }]
				: [{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.35 }, { transform: 'scale(1)' }],
			{ duration: opening ? 380 : 360, delay: opening ? 0 : 200, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.4)' });
		} catch {
			// Not animatable: the surface's own motion is enough.
		}
	}
	return opening
		? el.animate([folded, open], { duration: 420, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)' })
		: el.animate([open, folded], { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.75, 0.2)', fill: 'forwards' });
}

/**
 * The same pop driven by a Mün spring instead of fixed keyframes, for hover
 * surfaces that open and close quickly: a reversal picks up from wherever the
 * surface is, so hovering off and back on mid-way never jumps or leaves the
 * surface folded. `content` fades with the second half of the unfold.
 */
export function springPop(el: HTMLElement, origin: () => SheetOrigin | null, content?: () => HTMLElement | null) {
	const p = motionValue(0);
	let motion: AnimationControls | null = null;
	let geometry: { tip: { x: number; y: number }; dx: number; dy: number; from: number; far: number } | null = null;

	const measure = () => {
		const o = origin();
		if (o == null) return null;
		const previous = el.style.transform;
		el.style.transform = 'none';
		const box = el.getBoundingClientRect();
		el.style.transform = previous;
		const r = liveOriginRect(o);
		const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));
		const edge = Math.min(28, box.width / 2, box.height / 2);
		const tip = {
			x: clamp(r.left + r.width / 2 - box.left, edge, box.width - edge),
			y: clamp(r.top + r.height / 2 - box.top, edge, box.height - edge),
		};
		return {
			tip,
			dx: r.left + r.width / 2 - (box.left + tip.x),
			dy: r.top + r.height / 2 - (box.top + tip.y),
			from: Math.min(r.width, r.height) / 2,
			far: Math.hypot(Math.max(tip.x, box.width - tip.x), Math.max(tip.y, box.height - tip.y)) + 40,
		};
	};

	const paint = () => {
		// The surface may still be moving into place (its position and height are
		// set after it mounts), so follow it every frame instead of trusting the
		// first measurement; otherwise it grows from a stale corner.
		geometry = measure() ?? geometry;
		if (geometry == null) return;
		const v = p.get();
		const { tip, dx, dy, from, far } = geometry;
		// Small surfaces start at the origin's size; the scale only shrinks to 0.3
		// so the blur behind never collapses to a smear.
		const scale = 0.3 + 0.7 * v;
		el.style.transformOrigin = `${tip.x}px ${tip.y}px`;
		el.style.transform = `translate(${dx * (1 - v)}px, ${dy * (1 - v)}px) scale(${scale})`;
		const radius = Math.max(0, from / scale + (far - from / scale) * Math.min(1, Math.max(0, v)));
		el.style.clipPath = v >= 0.999 ? '' : `circle(${radius}px at ${tip.x}px ${tip.y}px)`;
		const c = content?.();
		if (c) c.style.opacity = String(Math.min(1, Math.max(0, (v - 0.35) / 0.5)));
	};
	p.subscribeValue(paint, { emitCurrent: false });

	const run = (to: number, spec: { response: number; dampingRatio: number }) => {
		motion?.cancel();
		geometry = measure() ?? geometry;
		if (geometry == null) {
			p.set(to);
			return Promise.resolve();
		}
		motion = animate(p, to, spring(spec));
		return motion.finished.then(() => undefined, () => undefined);
	};

	return {
		open: () => run(1, { response: 0.36, dampingRatio: 0.74 }),
		close: () => run(0, { response: 0.22, dampingRatio: 1 }),
		/** Jump to rest, e.g. when animations are off. */
		reset() {
			motion?.cancel();
			p.set(1);
			el.style.transform = '';
			el.style.clipPath = '';
		},
	};
}
