/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * One layer scale for the shell, bottom to top. Every shell surface that
 * stacks takes its z-index from here, so the order is stated once:
 *
 *   page content            0 (stacking contexts inside the page)
 *   sticky page chrome   1000 (page headers, timeline queue button, deck column headers)
 *   shell drawers        1001 (menu and widgets drawers and their scrims)
 *   popups      500000–3000000 (os.claimZIndex bands: veryLow, low, middle, high)
 *   toasts           3900000 (notification toasts stay above dialogs)
 *   blocking wait    4000000 (the global spinner that blocks input)
 *   system           2147483646–7 (bot / safe mode / dev warnings; never covered)
 *
 * The values match what shipped before this module, so adopting it changes no
 * stacking. To add a layer, add it here in order instead of picking a number.
 */
export const layers = Object.freeze({
	sticky: 1000,
	drawer: 1001,
	toast: 3900000,
	wait: 4000000,
	systemNotice: 2147483646,
	systemWarning: 2147483647,
});

export type Layer = keyof typeof layers;

/**
 * Publishes the scale as `--MI-layer-<name>` custom properties on <html>, so
 * stylesheets (including global and Mün module styles) can write
 * `z-index: var(--MI-layer-drawer, 1001)`. Every use keeps today's value as its
 * fallback, so CSS does not depend on this having run.
 */
export function installLayerTokens(target: HTMLElement = document.documentElement) {
	for (const [name, value] of Object.entries(layers)) {
		target.style.setProperty(`--MI-layer-${name}`, String(value));
	}
}
