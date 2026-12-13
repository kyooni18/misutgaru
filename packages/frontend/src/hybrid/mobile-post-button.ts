/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { MobileSection } from '@/utility/mobile-section.js';
import { mobilePostButtonView } from '../ui/_common_/mobile-post-button.mun';
import { defineMunIsland } from './mun-island.js';

export interface MobilePostButtonInputs extends Record<string, unknown> {
	readonly dock: boolean;
	readonly blur: boolean;
	readonly section: MobileSection;
	readonly destinations: readonly Readonly<{ key: MobileSection; label: string; icon: string; unread?: boolean }>[];
	readonly tucked: boolean;
	readonly label: string;
	/** In-app animation preference; OS reduced motion is applied by the engine. */
	readonly animation: boolean;
}
export interface MobilePostButtonServices {
	post(): void;
	select(section: MobileSection): void;
}

export const mobilePostButton = defineMunIsland<MobilePostButtonInputs, MobilePostButtonServices>((inputs, context) => mobilePostButtonView(inputs, context.services));

if (import.meta.hot) import.meta.hot.accept('../ui/_common_/mobile-post-button.mun', module => {
	if (!module) return;
	mobilePostButton.replaceRender((inputs, context) => module.mobilePostButtonView(inputs, context.services));
});
