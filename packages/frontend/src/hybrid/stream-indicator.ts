/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { streamIndicatorView } from '../ui/_common_/stream-indicator.mun';
import { defineMunIsland } from './mun-island.js';

export interface StreamIndicatorInputs extends Record<string, unknown> {
	readonly text: { readonly disconnected: string; readonly reload: string; readonly doNothing: string };
}
export interface StreamIndicatorServices {
	dismiss(): void;
	reload(): void;
}

export const streamIndicator = defineMunIsland<StreamIndicatorInputs, StreamIndicatorServices>((inputs, context) => streamIndicatorView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/stream-indicator.mun', module => {
	if (!module) return;
	streamIndicator.replaceRender((inputs, context) => module.streamIndicatorView(inputs, context.services));
});
