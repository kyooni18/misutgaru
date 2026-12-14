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
