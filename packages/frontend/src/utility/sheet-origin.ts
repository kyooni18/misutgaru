/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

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

/**
 * The pop: a circle reveal centred on the surface's point nearest the origin,
 * scaled down onto the origin's centre, and back. The origin presses in as the
 * surface leaves it and pops when the surface lands in it. `fade` dims the
 * whole surface; leave it off for surfaces with a backdrop blur, which opacity
 * on the element would break.
 */
export function popFromOrigin(el: HTMLElement, origin: SheetOrigin, opening: boolean, fade = true): Animation {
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
