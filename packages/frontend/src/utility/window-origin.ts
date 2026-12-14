/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Where a window came from. A window is not a free-floating OS frame: it is the
 * answer to a button press, so it grows out of that button, points back at it
 * and shrinks back into it when dismissed. Callers do not have to pass the
 * button around: the last click is remembered here and picked up by MkWindow
 * when it mounts a moment later.
 */

export type WindowOrigin = {
	el: Element;
	/** Rect at the time the window opened; used if the element has gone by close. */
	rect: DOMRect;
};

export type TetherSide = 'left' | 'right' | 'top' | 'bottom';

export type WindowPlacement = {
	left: number;
	top: number;
	width: number;
	height: number;
	/** Which side of the button the window sits on. */
	side: TetherSide;
	/** Where the tail tip leaves the window edge, in window-local px. */
	point: { x: number; y: number };
};

const CLICKABLE = 'button, a, [role="button"], [role="menuitem"], [role="tab"], ._button, ._buttonPrimary';
// A window opens synchronously or on the next frames after the press.
const FRESH_MS = 1500;
const GAP = 16;
const MARGIN = 12;
const MIN_USEFUL_WIDTH = 360;

let last: { el: Element; at: number } | null = null;

if (typeof document !== 'undefined') {
	document.addEventListener('click', ev => {
		const target = ev.target;
		if (!(target instanceof Element)) return;
		const el = target.closest(CLICKABLE) ?? target;
		last = { el, at: Date.now() };
	}, true);
}

/** The button that just opened a window, or null when none can be pointed at. */
export function takeWindowOrigin(): WindowOrigin | null {
	const entry = last;
	last = null;
	if (entry == null || Date.now() - entry.at > FRESH_MS || !entry.el.isConnected) return null;
	const rect = entry.el.getBoundingClientRect();
	if (rect.width === 0 || rect.height === 0) return null;
	return { el: entry.el, rect };
}

/** Rect of the origin now, falling back to where it was. */
export function liveOriginRect(origin: WindowOrigin): DOMRect {
	return origin.el.isConnected ? origin.el.getBoundingClientRect() : origin.rect;
}

function clamp(n: number, min: number, max: number): number {
	return Math.min(Math.max(n, min), Math.max(min, max));
}

/**
 * Put a window of the wanted size beside the button, preferring the side with
 * room: right of a left sidebar, below a header button, and so on.
 */
export function placeNearOrigin(rect: DOMRect, wantW: number, wantH: number, vw = window.innerWidth, vh = window.innerHeight): WindowPlacement | null {
	const cx = rect.left + rect.width / 2;
	const cy = rect.top + rect.height / 2;
	const height = Math.min(wantH, vh - MARGIN * 2);

	// Beside the button: the tail sits on the vertical edge.
	const sideways = (side: 'left' | 'right'): WindowPlacement | null => {
		const room = side === 'right' ? vw - MARGIN - (rect.right + GAP) : rect.left - GAP - MARGIN;
		const width = Math.min(wantW, room);
		if (width < Math.min(wantW, MIN_USEFUL_WIDTH)) return null;
		const left = side === 'right' ? rect.right + GAP : rect.left - GAP - width;
		const top = clamp(cy - 72, MARGIN, vh - MARGIN - height);
		return { left, top, width, height, side, point: { x: side === 'right' ? 0 : width, y: clamp(cy - top, 28, height - 28) } };
	};

	// Above or below the button: the tail sits on the horizontal edge.
	const vertical = (side: 'top' | 'bottom'): WindowPlacement | null => {
		const room = side === 'bottom' ? vh - MARGIN - (rect.bottom + GAP) : rect.top - GAP - MARGIN;
		const h = Math.min(height, room);
		if (h < 220) return null;
		const width = Math.min(wantW, vw - MARGIN * 2);
		const left = clamp(cx - width / 2, MARGIN, vw - MARGIN - width);
		const top = side === 'bottom' ? rect.bottom + GAP : rect.top - GAP - h;
		return { left, top, width, height: h, side, point: { x: clamp(cx - left, 28, width - 28), y: side === 'bottom' ? 0 : h } };
	};

	// Sidebar buttons live on the left, so look right first there; elsewhere
	// prefer under the button, which is where menus already open.
	const order: Array<() => WindowPlacement | null> = cx < vw / 2
		? [() => sideways('right'), () => vertical('bottom'), () => vertical('top'), () => sideways('left')]
		: [() => sideways('left'), () => vertical('bottom'), () => vertical('top'), () => sideways('right')];

	for (const attempt of order) {
		const placement = attempt();
		if (placement) return placement;
	}
	return null;
}
