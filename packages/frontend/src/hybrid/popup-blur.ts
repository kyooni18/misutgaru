/*
 * SPDX-FileCopyrightText: Misutgaru contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { popupBlurView, sheetBlurView } from '@/components/MkUserPopupBlur.mun';
import { defineMunIsland } from './mun-island.js';

export const popupBlur = defineMunIsland<{ amount: number }>(({ amount }) => popupBlurView(amount));
export const sheetBlur = defineMunIsland<{ amount: number; vertical?: boolean }>(({ amount, vertical }) => sheetBlurView(amount, vertical));
if (import.meta.hot) {
	import.meta.hot.accept('../components/MkUserPopupBlur.mun', module => {
		if (module) popupBlur.replaceRender(({ amount }) => module.popupBlurView(amount));
		if (module) sheetBlur.replaceRender(({ amount, vertical }) => module.sheetBlurView(amount, vertical));
	});
}
